import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { campaign } from "@/lib/products";
import { createRedEnlaceQr, hasRedEnlaceConfig } from "@/lib/redenlace";
import { sendOrderReceivedEmails } from "@/lib/order-email";

const reservationSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().regex(/^[0-9+() -]{7,22}$/),
  customer_email: z.string().trim().email().max(254),
  delivery_zone: z.string().trim().min(2).max(140),
  consultant_code: z.string().trim().min(4).max(20).regex(/^[a-zA-Z0-9-]+$/),
  payment_choice: z.enum(["qr", "reserve"]),
  items: z.array(z.object({ sku: z.string().trim().min(1).max(80), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
});

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

export async function POST(request: Request) {
  const connection = config();
  if (!connection) {
    return NextResponse.json({ error: "Las reservas todavía no están conectadas al sistema. Avísale a Jenny para activar la base de datos." }, { status: 503 });
  }

  const parsed = reservationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa tus datos y el código de tu consultora." }, { status: 400 });

  const db = createClient(connection.url, connection.key);
  let selectedConsultant: { display_name: string; email: string | null; auth_user_id: string | null; payment_qr_url: string | null; payment_establishment_id?: string | null; payment_establishment_name?: string | null } | null = null;
  if (parsed.data.payment_choice === "qr") {
    const { data: consultantWithGateway, error: consultantError } = await db.from("consultant_codes")
      .select("display_name,email,auth_user_id,payment_qr_url,payment_establishment_id,payment_establishment_name")
      .eq("code", parsed.data.consultant_code.toUpperCase()).eq("active", true).maybeSingle();
    if (consultantError) {
      return NextResponse.json({ error: "El pago QR exacto todavía no está configurado. Puedes guardar la reserva y coordinar el pago con tu consultora." }, { status: 503 });
    }
    selectedConsultant = consultantWithGateway;
    if (!hasRedEnlaceConfig() || !selectedConsultant?.payment_establishment_id || !selectedConsultant.payment_establishment_name) {
      return NextResponse.json({ error: "El QR por el importe exacto aún no está habilitado para esta consultora. Selecciona ‘Reservar y coordinar luego’ o consulta a tu consultora." }, { status: 503 });
    }
  }
  const reservationArgs = {
    p_customer_name: parsed.data.customer_name,
    p_customer_phone: parsed.data.customer_phone,
    p_customer_email: parsed.data.customer_email,
    p_delivery_zone: parsed.data.delivery_zone,
    p_consultant_code: parsed.data.consultant_code.toUpperCase(),
    p_payment_choice: parsed.data.payment_choice,
    p_items: parsed.data.items,
  };
  let { data, error } = await db.rpc("create_guest_reservation", { ...reservationArgs, p_campaign: campaign.name });
  // Keep checkout usable before the campaign migration has been applied.
  if (error && ["42883", "PGRST202"].includes(error.code || "")) {
    ({ data, error } = await db.rpc("create_guest_reservation", reservationArgs));
  }

  if (error) {
    if (["42883", "42P01", "PGRST202", "PGRST205"].includes(error.code || "")) {
      return NextResponse.json({ error: "El sistema de reservas necesita su configuración de Supabase. Avísale a Jenny para activarlo." }, { status: 503 });
    }
    const message = error.message.includes("Código de consultora inválido")
      ? "No encontramos ese código. Revísalo con tu consultora."
      : error.message.includes("producto ya no está disponible")
        ? "Un producto cambió de disponibilidad. Actualiza tu bolsa y vuelve a intentar."
        : "No se pudo registrar la reserva. Inténtalo otra vez o contacta a tu consultora.";
    return NextResponse.json({ error: message }, { status: 409 });
  }

  const reservation = Array.isArray(data) ? data[0] : data;
  if (!reservation?.reservation_code) return NextResponse.json({ error: "No se recibió el código de reserva." }, { status: 500 });
  let consultant = selectedConsultant;
  if (!consultant) ({ data: consultant } = await db.from("consultant_codes").select("display_name,email,auth_user_id,payment_qr_url,payment_establishment_id,payment_establishment_name").eq("code", parsed.data.consultant_code.toUpperCase()).maybeSingle());
  if (!consultant) {
    const fallback = await db.from("consultant_codes").select("display_name,email,auth_user_id,payment_qr_url").eq("code", parsed.data.consultant_code.toUpperCase()).maybeSingle();
    consultant = fallback.data as typeof consultant;
  }
  let consultantEmail = consultant?.email || null;
  if (!consultantEmail && consultant?.auth_user_id) {
    const { data: account } = await db.auth.admin.getUserById(consultant.auth_user_id);
    consultantEmail = account.user?.email || null;
  }
  let dynamicQr: { reference: string; qr: string; expiresAt: string | null } | null = null;
  let automaticConfirmation = false;
  if (parsed.data.payment_choice === "qr" && hasRedEnlaceConfig() && consultant?.payment_establishment_id && consultant.payment_establishment_name) {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin;
      const created = await createRedEnlaceQr({
        amount: Number(reservation.total),
        reference: reservation.reservation_code,
        consultantEstablishmentId: consultant.payment_establishment_id,
        consultantEstablishmentName: consultant.payment_establishment_name,
        webhookUrl: `${baseUrl}/api/payments/redenlace/webhook`,
      });
      if (created.configured) {
        dynamicQr = { reference: created.reference, qr: created.qr, expiresAt: created.expiresAt };
        const { error: savePaymentError } = await db.from("reservations").update({
          payment_provider_reference: created.reference,
          payment_qr_data: created.qr,
          payment_qr_expires_at: created.expiresAt,
        }).eq("reservation_code", reservation.reservation_code);
        automaticConfirmation = !savePaymentError;
      }
    } catch {
      // Keep the saved order and its consultant QR available if the gateway is temporarily offline.
    }
  }
  const { data: emailItems } = await db.from("reservation_items").select("product_name,quantity,unit_price").eq("reservation_id", reservation.reservation_id);
  const emails = await sendOrderReceivedEmails({
    reservationCode: reservation.reservation_code,
    customerName: parsed.data.customer_name,
    customerEmail: parsed.data.customer_email,
    customerPhone: parsed.data.customer_phone,
    deliveryZone: parsed.data.delivery_zone,
    consultantName: reservation.consultant_name || consultant?.display_name || "Tu consultora",
    consultantEmail,
    total: Number(reservation.total),
    paymentChoice: parsed.data.payment_choice,
    paymentStatus: "pending",
    items: emailItems || [],
  });
  return NextResponse.json({
    reservation_code: reservation.reservation_code,
    total: Number(reservation.total),
    consultant_name: reservation.consultant_name,
    payment_choice: parsed.data.payment_choice,
    // A static consultant QR cannot guarantee the cart total. Never present it as checkout payment.
    payment_qr_url: null,
    payment_qr_data: dynamicQr?.qr || null,
    payment_qr_expires_at: dynamicQr?.expiresAt || null,
    payment_dynamic: Boolean(dynamicQr),
    payment_automatic_confirmation: automaticConfirmation,
    notification_emails: emails,
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
