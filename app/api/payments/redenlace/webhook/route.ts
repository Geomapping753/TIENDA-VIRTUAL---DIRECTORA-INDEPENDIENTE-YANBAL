import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendPaymentConfirmedEmails } from "@/lib/order-email";

export const runtime = "nodejs";

type WebhookPayload = {
  estado?: string;
  codigoRespuesta?: string;
  numeroReferencia?: string;
  numeroReferenciaOriginante?: string;
  monto?: number | string;
  importe?: number | string;
};

export async function POST(request: Request) {
  const secret = process.env.REDENLACE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook no configurado." }, { status: 503 });
  if (request.headers.get("x-yanbal-hook") !== secret) return NextResponse.json({ error: "Notificación no autorizada." }, { status: 401 });
  const payload = await request.json().catch(() => null) as WebhookPayload | null;
  if (!payload) return NextResponse.json({ error: "Notificación inválida." }, { status: 400 });
  const originReference = String(payload.numeroReferenciaOriginante || "").trim();
  const providerReference = String(payload.numeroReferencia || "").trim();
  if (!/^[A-Za-z0-9-]{8,30}$/.test(originReference) || !/^[A-Za-z0-9-]{4,40}$/.test(providerReference)) {
    return NextResponse.json({ error: "Referencia inválida." }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ error: "Base de datos no configurada." }, { status: 503 });
  const db = createClient(url, service);
  const { data: reservation, error } = await db.from("reservations")
    .select("id,reservation_code,customer_name,customer_email,customer_phone,delivery_zone,payment_choice,total,payment_provider_reference,payment_status,consultant:consultant_codes(display_name,email),reservation_items(product_name,quantity,unit_price)")
    .eq("reservation_code", originReference).maybeSingle();
  if (error) return NextResponse.json({ error: "No se pudo comprobar el pedido." }, { status: 503 });
  if (!reservation || reservation.payment_provider_reference !== providerReference) return NextResponse.json({ error: "El QR no coincide con el pedido." }, { status: 404 });
  const paidAmount = Number(payload.monto ?? payload.importe);
  if (!Number.isFinite(paidAmount) || paidAmount.toFixed(2) !== Number(reservation.total).toFixed(2)) {
    return NextResponse.json({ error: "El monto confirmado no coincide con el pedido." }, { status: 409 });
  }
  if (payload.estado !== "PAGADO" && payload.codigoRespuesta !== "SUCCESS") return NextResponse.json({ ok: true, ignored: true });
  if (reservation.payment_choice !== "qr") return NextResponse.json({ error: "Este pedido no usa pago QR." }, { status: 409 });
  if (reservation.payment_status === "paid") return NextResponse.json({ ok: true, already_paid: true });
  const { error: updateError } = await db.from("reservations").update({ payment_status: "paid", updated_at: new Date().toISOString() }).eq("id", reservation.id);
  if (updateError) return NextResponse.json({ error: "No se pudo registrar la confirmación." }, { status: 503 });
  const consultant = Array.isArray(reservation.consultant) ? reservation.consultant[0] : reservation.consultant;
  const emails = await sendPaymentConfirmedEmails({
    reservationCode: reservation.reservation_code,
    customerName: reservation.customer_name,
    customerEmail: reservation.customer_email,
    customerPhone: reservation.customer_phone,
    deliveryZone: reservation.delivery_zone,
    consultantName: consultant?.display_name || "Tu consultora",
    consultantEmail: consultant?.email || null,
    total: Number(reservation.total),
    paymentChoice: reservation.payment_choice,
    paymentStatus: "paid",
    items: reservation.reservation_items || [],
  });
  return NextResponse.json({ ok: true, notification_emails: emails });
}
