import { randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const inputSchema = z.object({ email: z.string().trim().email().max(254) });

export async function POST(request: Request) {
  const expectedToken = process.env.YANBAL_BOOTSTRAP_TOKEN;
  const adminEmail = process.env.YANBAL_ADMIN_EMAIL?.trim().toLowerCase();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const suppliedToken = request.headers.get("x-setup-token") || "";
  if (!expectedToken || !adminEmail || !url || !serviceKey) {
    return NextResponse.json({ error: "El alta inicial aún no está configurada por la administración." }, { status: 503 });
  }
  const suppliedBytes = Buffer.from(suppliedToken);
  const expectedBytes = Buffer.from(expectedToken);
  if (suppliedBytes.length !== expectedBytes.length || !timingSafeEqual(suppliedBytes, expectedBytes)) {
    return NextResponse.json({ error: "No se pudo autorizar esta activación." }, { status: 403 });
  }
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.email.toLowerCase() !== adminEmail) {
    return NextResponse.json({ error: "Usa el correo configurado para la administradora inicial." }, { status: 400 });
  }

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: existingAdmin, error: checkError } = await db.from("profiles").select("id").eq("role", "admin").limit(1).maybeSingle();
  if (checkError) return NextResponse.json({ error: "No se pudo comprobar el estado de administración. Aplica las migraciones de Supabase." }, { status: 503 });
  if (existingAdmin) return NextResponse.json({ error: "La administración inicial ya fue activada. Inicia sesión o usa la recuperación de cuenta." }, { status: 409 });

  const temporaryPassword = randomBytes(24).toString("base64url");
  const { data: invitation, error: createError } = await db.auth.admin.generateLink({
    type: "invite",
    email: adminEmail,
    options: { data: { full_name: "Jenny Candia Quiroz", must_change_password: true } },
  });
  if (createError || !invitation.user) {
    console.error("Initial administrator creation failed", createError?.code, createError?.message);
    return NextResponse.json({ error: `No se pudo crear la cuenta inicial: ${createError?.message || "Supabase no devolvió el usuario."}` }, { status: 502 });
  }
  const { data: created, error: passwordError } = await db.auth.admin.updateUserById(invitation.user.id, { password: temporaryPassword, email_confirm: true, user_metadata: { full_name: "Jenny Candia Quiroz", must_change_password: true } });
  if (passwordError || !created.user) {
    await db.auth.admin.deleteUser(invitation.user.id);
    return NextResponse.json({ error: `No se pudo fijar la contraseña inicial: ${passwordError?.message || "Supabase no devolvió el usuario."}` }, { status: 502 });
  }

  const { error: roleError } = await db.from("profiles").update({ full_name: "Jenny Candia Quiroz", role: "admin" }).eq("id", created.user.id);
  if (roleError) {
    await db.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: "La invitación no quedó habilitada. Verifica que c15_consultant_accounts.sql esté aplicada." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, email: adminEmail, temporaryPassword, message: "Cuenta creada. Guarda esta contraseña temporal ahora; no volverá a mostrarse. Jenny puede cambiarla desde Mi cuenta." }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
