import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sendPaymentConfirmedEmails } from "@/lib/order-email";

async function admin(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !key || !token) return null;
  const { data, error } = await createClient(url, anon).auth.getUser(token);
  if (error || !data.user) return null;
  const db = createClient(url, key);
  const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return profile?.role === "admin" ? db : null;
}

export async function GET(request: Request) {
  const db = await admin(request);
  if (!db) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const rows: Record<string, unknown>[] = [];
  let campaignTracking = true;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("reservations")
      .select("id,reservation_code,customer_name,customer_phone,delivery_zone,payment_choice,status,payment_status,total,created_at,campaign,consultant:consultant_codes(code,display_name),reservation_items(sku,product_name,quantity,unit_price)")
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      campaignTracking = false;
      const { data: fallbackData, error: fallbackError } = await db
        .from("reservations")
        .select("id,reservation_code,customer_name,customer_phone,delivery_zone,payment_choice,status,payment_status,total,created_at,consultant:consultant_codes(code,display_name),reservation_items(sku,product_name,quantity,unit_price)")
        .order("created_at", { ascending: false })
        .range(from, from + 999);
      if (fallbackError) return NextResponse.json({ error: "No se pudieron cargar las reservas." }, { status: 500 });
      rows.push(...(fallbackData || []).map((row) => ({ ...row, campaign: null })));
      if (!fallbackData || fallbackData.length < 1000) break;
      continue;
    }
    if (error) return NextResponse.json({ error: "No se pudieron cargar las reservas." }, { status: 500 });
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const { data: stats } = await db.rpc("admin_consultant_stats");
  return NextResponse.json({ reservations: rows, stats: stats || [], campaignTracking }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const db = await admin(request);
  if (!db) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const schema = z.object({
    reservation_code: z.string().trim().min(8).max(20),
    status: z.enum(["pending", "confirmed", "cancelled"]).optional(),
    payment_status: z.enum(["pending", "reported", "paid", "rejected"]).optional(),
  }).refine((value) => value.status || value.payment_status);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Actualización inválida." }, { status: 400 });
  const { reservation_code, ...changes } = parsed.data;
  const { data: before } = await db.from("reservations")
    .select("id,reservation_code,customer_name,customer_email,customer_phone,delivery_zone,payment_choice,payment_status,total,consultant:consultant_codes(display_name,email),reservation_items(product_name,quantity,unit_price)")
    .eq("reservation_code", reservation_code).maybeSingle();
  if (!before) return NextResponse.json({ error: "No se encontró ese pedido." }, { status: 404 });
  const { error } = await db.from("reservations").update({ ...changes, updated_at: new Date().toISOString() }).eq("reservation_code", reservation_code);
  if (error) return NextResponse.json({ error: "No se pudo actualizar la reserva." }, { status: 500 });
  if (changes.payment_status === "paid" && before.payment_status !== "paid") {
    const consultant = Array.isArray(before.consultant) ? before.consultant[0] : before.consultant;
    const notification_emails = await sendPaymentConfirmedEmails({
      reservationCode: before.reservation_code,
      customerName: before.customer_name,
      customerEmail: before.customer_email,
      customerPhone: before.customer_phone,
      deliveryZone: before.delivery_zone,
      consultantName: consultant?.display_name || "Tu consultora",
      consultantEmail: consultant?.email || null,
      total: Number(before.total),
      paymentChoice: before.payment_choice,
      paymentStatus: "paid",
      items: before.reservation_items || [],
    });
    return NextResponse.json({ ok: true, notification_emails });
  }
  return NextResponse.json({ ok: true });
}
