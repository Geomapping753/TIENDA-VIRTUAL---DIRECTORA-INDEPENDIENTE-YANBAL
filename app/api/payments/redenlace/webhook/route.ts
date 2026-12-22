import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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
    .select("id,reservation_code,total,payment_provider_reference,payment_status")
    .eq("reservation_code", originReference).maybeSingle();
  if (error) return NextResponse.json({ error: "No se pudo comprobar el pedido." }, { status: 503 });
  if (!reservation || reservation.payment_provider_reference !== providerReference) return NextResponse.json({ error: "El QR no coincide con el pedido." }, { status: 404 });
  const paidAmount = Number(payload.monto ?? payload.importe);
  if (!Number.isFinite(paidAmount) || paidAmount.toFixed(2) !== Number(reservation.total).toFixed(2)) {
    return NextResponse.json({ error: "El monto confirmado no coincide con el pedido." }, { status: 409 });
  }
  if (payload.estado !== "PAGADO" && payload.codigoRespuesta !== "SUCCESS") return NextResponse.json({ ok: true, ignored: true });
  if (reservation.payment_status === "paid") return NextResponse.json({ ok: true, already_paid: true });
  const { error: updateError } = await db.from("reservations").update({ payment_status: "paid", updated_at: new Date().toISOString() }).eq("id", reservation.id);
  if (updateError) return NextResponse.json({ error: "No se pudo registrar la confirmación." }, { status: 503 });
  return NextResponse.json({ ok: true });
}
