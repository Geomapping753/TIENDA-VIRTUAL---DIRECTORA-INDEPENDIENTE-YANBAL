import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !token) return NextResponse.json({ error: "Inicia sesión para ver tus pedidos." }, { status: 401 });
  const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth.user) return NextResponse.json({ error: "Sesión inválida." }, { status: 401 });
  const { data: profile } = await db.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (profile?.role !== "consultant") return NextResponse.json({ error: "Panel solo para consultoras." }, { status: 403 });
  const { data: reservations, error } = await db.from("reservations")
    .select("reservation_code,customer_name,customer_phone,delivery_zone,payment_choice,status,payment_status,total,created_at,reservation_items(sku,product_name,quantity,unit_price)")
    .order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "No se pudieron cargar tus pedidos." }, { status: 500 });
  return NextResponse.json({ reservations: reservations || [] }, { headers: { "Cache-Control": "no-store" } });
}
