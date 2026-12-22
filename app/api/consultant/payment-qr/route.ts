import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const runtime = "nodejs";

async function consultant(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !service || !token) return null;
  const { data: auth, error } = await createClient(url, anon).auth.getUser(token);
  if (error || !auth.user) return null;
  const db = createClient(url, service);
  const { data: profile } = await db.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (profile?.role !== "consultant") return null;
  let { data: linked } = await db.from("consultant_codes").select("id,code,payment_qr_url,payment_establishment_id,payment_establishment_name").eq("auth_user_id", auth.user.id).maybeSingle();
  if (!linked) {
    const fallback = await db.from("consultant_codes").select("id,code,payment_qr_url").eq("auth_user_id", auth.user.id).maybeSingle();
    linked = fallback.data ? { ...fallback.data, payment_establishment_id: null, payment_establishment_name: null } : null;
  }
  return linked ? { db, url, userId: auth.user.id, linked } : null;
}

export async function GET(request: Request) {
  const access = await consultant(request);
  if (!access) return NextResponse.json({ error: "No se encontró una cuenta de consultora activa." }, { status: 403 });
  return NextResponse.json({ payment_qr_url: access.linked.payment_qr_url, payment_establishment_id: access.linked.payment_establishment_id, payment_establishment_name: access.linked.payment_establishment_name }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const access = await consultant(request);
  if (!access) return NextResponse.json({ error: "No se encontró una cuenta de consultora activa." }, { status: 403 });
  const parsed = z.object({
    payment_establishment_id: z.union([z.literal(""), z.string().trim().regex(/^\d{1,15}$/)]),
    payment_establishment_name: z.string().trim().min(2).max(120),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa el ID y el nombre del establecimiento aprobado por ATC." }, { status: 400 });
  const { error } = await access.db.from("consultant_codes").update({
    payment_establishment_id: parsed.data.payment_establishment_id || null,
    payment_establishment_name: parsed.data.payment_establishment_name,
  }).eq("auth_user_id", access.userId);
  if (error) return NextResponse.json({ error: "No se pudo guardar el establecimiento. Confirma que c18 esté aplicada y que el ID esté habilitado." }, { status: 503 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const access = await consultant(request);
  if (!access) return NextResponse.json({ error: "No se encontró una cuenta de consultora activa." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Selecciona una imagen de QR." }, { status: 400 });
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size < 1 || file.size > 3 * 1024 * 1024) {
    return NextResponse.json({ error: "El QR debe ser PNG, JPG o WebP y pesar hasta 3 MB." }, { status: 400 });
  }
  const bucket = "consultant-payment-qrs";
  const { error: bucketError } = await access.db.storage.createBucket(bucket, { public: true, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"] });
  if (bucketError && !/already exists/i.test(bucketError.message)) return NextResponse.json({ error: "No se pudo preparar el espacio seguro para el QR." }, { status: 503 });
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${access.linked.code}/${Date.now()}-${randomBytes(5).toString("hex")}.${extension}`;
  const { error: uploadError } = await access.db.storage.from(bucket).upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: file.type, upsert: false, cacheControl: "3600" });
  if (uploadError) return NextResponse.json({ error: "No se pudo guardar el QR. Inténtalo de nuevo." }, { status: 502 });
  const { data } = access.db.storage.from(bucket).getPublicUrl(path);
  const { error: updateError } = await access.db.from("consultant_codes").update({ payment_qr_url: data.publicUrl }).eq("auth_user_id", access.userId);
  if (updateError) return NextResponse.json({ error: "La imagen se subió, pero no se pudo asociar a tu cuenta." }, { status: 503 });
  return NextResponse.json({ payment_qr_url: data.publicUrl }, { headers: { "Cache-Control": "no-store" } });
}
