import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ consultants: [] }, { headers: { "Cache-Control": "no-store" } });
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.from("consultant_codes").select("code,display_name,payment_qr_url").eq("active", true).order("display_name");
  if (error) return NextResponse.json({ error: "No se pudo cargar la lista de consultoras." }, { status: 500 });
  return NextResponse.json({ consultants: data || [] }, { headers: { "Cache-Control": "no-store" } });
}
