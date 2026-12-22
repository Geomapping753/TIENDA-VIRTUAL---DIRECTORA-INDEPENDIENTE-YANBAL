import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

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
  return profile?.role === "admin" ? { db, url } : null;
}

export async function POST(request: Request) {
  const access = await admin(request);
  if (!access) return NextResponse.json({ error: "Acceso administrativo requerido." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const code = String(form?.get("code") || "").trim().toUpperCase();
  const file = form?.get("file");
  if (!/^[A-Z0-9-]{4,20}$/.test(code) || !(file instanceof File)) return NextResponse.json({ error: "Código o archivo inválido." }, { status: 400 });
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size < 1 || file.size > 3 * 1024 * 1024) return NextResponse.json({ error: "El QR debe ser PNG, JPG o WebP y pesar hasta 3 MB." }, { status: 400 });
  const { data: consultant } = await access.db.from("consultant_codes").select("id").eq("code", code).maybeSingle();
  if (!consultant) return NextResponse.json({ error: "No se encontró esa consultora." }, { status: 404 });
  const bucket = "consultant-payment-qrs";
  const { error: bucketError } = await access.db.storage.createBucket(bucket, { public: true, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"] });
  if (bucketError && !/already exists/i.test(bucketError.message)) return NextResponse.json({ error: "No se pudo preparar el espacio de imágenes." }, { status: 503 });
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${code}/${Date.now()}-${randomBytes(5).toString("hex")}.${extension}`;
  const { error } = await access.db.storage.from(bucket).upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: file.type, upsert: false, cacheControl: "3600" });
  if (error) return NextResponse.json({ error: "No se pudo guardar la imagen QR." }, { status: 502 });
  const { data } = access.db.storage.from(bucket).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl }, { headers: { "Cache-Control": "no-store" } });
}
