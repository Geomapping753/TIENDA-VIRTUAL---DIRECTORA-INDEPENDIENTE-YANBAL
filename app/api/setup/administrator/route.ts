import { timingSafeEqual } from "node:crypto";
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

  const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(adminEmail, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin}/cuenta`,
    data: { full_name: "Jenny Candia Quiroz" },
  });
  if (inviteError || !invited.user) return NextResponse.json({ error: "Supabase no pudo enviar la invitación. Revisa el correo saliente y que no exista ya una cuenta con ese correo." }, { status: 502 });

  const { error: roleError } = await db.from("profiles").update({ full_name: "Jenny Candia Quiroz", role: "admin" }).eq("id", invited.user.id);
  if (roleError) {
    await db.auth.admin.deleteUser(invited.user.id);
    return NextResponse.json({ error: "La invitación no quedó habilitada. Verifica que c15_consultant_accounts.sql esté aplicada." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, message: "Invitación enviada. Abre el correo de Jenny para definir una contraseña nueva y entrar al panel." }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
