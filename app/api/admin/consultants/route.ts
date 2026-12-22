import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const schema = z.object({
  display_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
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
  const { data, error } = await db.from("consultant_codes").select("id,code,display_name,phone,email,active,auth_user_id,payment_qr_url,created_at").order("display_name");
  if (error) return NextResponse.json({ error: "No se pudieron cargar los códigos." }, { status: 500 });
  return NextResponse.json({ consultants: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const db = await admin(request);
  if (!db) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa el nombre, correo y celular." }, { status: 400 });
  const temporaryPassword = randomBytes(24).toString("base64url");
  const { data: invitation, error: createError } = await db.auth.admin.generateLink({
    type: "invite",
    email: parsed.data.email,
    options: { data: { full_name: parsed.data.display_name, must_change_password: true } },
  });
  if (createError || !invitation.user) return NextResponse.json({ error: `No se pudo crear la cuenta: ${createError?.message || "Comprueba si el correo ya existe en Authentication → Users."}` }, { status: 502 });
  const { data: created, error: passwordError } = await db.auth.admin.updateUserById(invitation.user.id, { password: temporaryPassword, email_confirm: true, user_metadata: { full_name: parsed.data.display_name, must_change_password: true } });
  if (passwordError || !created.user) {
    await db.auth.admin.deleteUser(invitation.user.id);
    return NextResponse.json({ error: `No se pudo fijar la contraseña inicial: ${passwordError?.message || "Supabase no devolvió el usuario."}` }, { status: 502 });
  }
  const { error: roleError } = await db.from("profiles").update({ full_name: parsed.data.display_name, role: "consultant", phone: parsed.data.phone || null }).eq("id", created.user.id);
  if (roleError) {
    await db.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: "La cuenta no se pudo habilitar como consultora. Aplica la migración c15 y vuelve a intentar." }, { status: 503 });
  }
  const code = "YC-" + randomBytes(4).toString("hex").toUpperCase();
  const { data, error } = await db.from("consultant_codes").insert({
    code,
    display_name: parsed.data.display_name,
    phone: parsed.data.phone || null,
    email: parsed.data.email,
    auth_user_id: created.user.id,
  }).select("id,code,display_name,phone,email,active,auth_user_id,payment_qr_url,created_at").single();
  if (error) {
    await db.from("profiles").update({ role: "customer" }).eq("id", created.user.id);
    await db.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: "La invitación se envió, pero no se pudo crear el perfil. Revisa que c15 esté aplicada." }, { status: 500 });
  }
  return NextResponse.json({ consultant: data, temporaryPassword, message: "Cuenta creada. Comparte la contraseña temporal de forma privada; la consultora puede cambiarla desde Mi cuenta." }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const db = await admin(request);
  if (!db) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const parsed = z.object({ code: z.string().trim().min(4).max(20), active: z.boolean().optional(), payment_qr_url: z.union([z.literal(""), z.string().url().max(1000)]).optional() }).refine((value) => value.active !== undefined || value.payment_qr_url !== undefined).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Actualización inválida." }, { status: 400 });
  const { code, ...changes } = parsed.data;
  const update: Record<string, unknown> = {};
  if (changes.active !== undefined) update.active = changes.active;
  if (changes.payment_qr_url !== undefined) update.payment_qr_url = changes.payment_qr_url || null;
  const { error } = await db.from("consultant_codes").update(update).eq("code", code);
  if (error) return NextResponse.json({ error: "No se pudo actualizar la cuenta." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
