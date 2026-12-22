import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export async function GET(request: Request) {
  const parsed = z.string().regex(/^[A-Z0-9-]{8,20}$/).safeParse(new URL(request.url).searchParams.get("code"));
  if (!parsed.success) return NextResponse.json({ error: "Código inválido." }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Sistema no disponible." }, { status: 503 });
  const db = createClient(url, key);
  const { data, error } = await db.from("reservations").select("payment_status").eq("reservation_code", parsed.data).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "No se encontró el pedido." }, { status: 404 });
  return NextResponse.json({ payment_status: data.payment_status || "pending" }, { headers: { "Cache-Control": "no-store" } });
}
