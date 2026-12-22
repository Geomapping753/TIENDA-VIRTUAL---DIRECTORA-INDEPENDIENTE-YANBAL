import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const schema = z.object({
  display_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(22).optional().default(""),
});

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
  const { data, error } = await db.from("consultant_codes").select("id,code,display_name,phone,active,created_at").order("display_name");
  if (error) return NextResponse.json({ error: "No se pudieron cargar los códigos." }, { status: 500 });
  return NextResponse.json({ consultants: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const db = await admin(request);
  if (!db) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa el nombre y el celular." }, { status: 400 });
  const code = "YC-" + randomBytes(4).toString("hex").toUpperCase();
  const { data, error } = await db.from("consultant_codes").insert({
    code,
    display_name: parsed.data.display_name,
    phone: parsed.data.phone || null,
  }).select("id,code,display_name,phone,active,created_at").single();
  if (error) return NextResponse.json({ error: "No se pudo crear el código. Inténtalo otra vez." }, { status: 500 });
  return NextResponse.json({ consultant: data }, { status: 201 });
}
