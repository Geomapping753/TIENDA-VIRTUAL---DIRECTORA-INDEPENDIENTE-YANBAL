"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, Clock3, ShieldCheck, UserRound } from "lucide-react";
import { getSupabase } from "@/lib/supabase-browser";

type Reservation = { reservation_code: string; customer_name: string; customer_phone: string; delivery_zone: string; status: string; payment_status: string; total: number; created_at: string; reservation_items: { product_name: string; quantity: number; unit_price: number }[] };
const field = { width: "100%", padding: "13px 14px", border: "1px solid #e2d3c8", background: "#fffaf6", marginTop: 6 } as const;

export default function Account() {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [paymentQrUrl, setPaymentQrUrl] = useState("");
  const [establishmentId, setEstablishmentId] = useState("");
  const [establishmentName, setEstablishmentName] = useState("");
  const [phone, setPhone] = useState("");
  const [zone, setZone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAccount = useCallback(async (activeSession: Session) => {
    if (!supabase) return;
    setLoading(true);
    const { data: profile, error } = await supabase.from("profiles").select("role,full_name,avatar_url,phone,zone").eq("id", activeSession.user.id).maybeSingle();
    if (error || !profile) { setRole("unauthorized"); setLoading(false); return; }
    setRole(profile.role);
    setName(profile.full_name || String(activeSession.user.user_metadata?.full_name || ""));
    setAvatarUrl(profile.avatar_url || "");
    setPhone(profile.phone || "");
    setZone(profile.zone || "");
    if (profile.role === "consultant") {
      const headers = { Authorization: "Bearer " + activeSession.access_token };
      const [response, qrResponse] = await Promise.all([
        fetch("/api/consultant/reservations", { headers, cache: "no-store" }),
        fetch("/api/consultant/payment-qr", { headers, cache: "no-store" }),
      ]);
      const data = await response.json();
      const qrData = await qrResponse.json();
      if (response.ok) setReservations(data.reservations || []);
      else setMessage(data.error || "No pudimos cargar tus pedidos.");
      if (qrResponse.ok) { setPaymentQrUrl(qrData.payment_qr_url || ""); setEstablishmentId(qrData.payment_establishment_id || ""); setEstablishmentName(qrData.payment_establishment_name || profile.full_name || ""); }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      const inviteFlow = typeof window !== "undefined" && /type=(invite|recovery)/i.test(window.location.search + window.location.hash);
      setNeedsPassword(inviteFlow);
      if (data.session) void loadAccount(data.session); else setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY" || event === "USER_UPDATED") setNeedsPassword(event === "PASSWORD_RECOVERY");
      if (next) void loadAccount(next); else { setRole(null); setReservations([]); setLoading(false); }
    });
    return () => subscription.unsubscribe();
  }, [supabase, loadAccount]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMessage("No se pudo iniciar sesión. Verifica tus datos o pide una invitación a Jenny.");
  }
  async function setNewPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || password.length < 10) { setMessage("Usa una contraseña de al menos 10 caracteres."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage("No se pudo guardar la contraseña. Solicita una nueva invitación o recuperación.");
    else { setPassword(""); setNeedsPassword(false); setMessage("Contraseña configurada. Ya puedes entrar a tu panel."); }
  }
  async function resetPassword() {
    if (!supabase || !email) { setMessage("Escribe tu correo para recibir el enlace de recuperación."); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/cuenta" });
    setBusy(false); setMessage(error ? "No se pudo enviar el enlace." : "Si el correo tiene una cuenta habilitada, recibirás un enlace para restablecer la contraseña.");
  }
  async function signOut() { await supabase?.auth.signOut(); setMessage("Sesión cerrada."); }
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || !session) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), avatar_url: avatarUrl, phone: phone.trim(), zone: zone.trim() }).eq("id", session.user.id);
    setBusy(false); setMessage(error ? "No se pudo guardar el perfil. Comprueba que la migración c15 esté aplicada." : "Perfil actualizado.");
  }
  async function uploadAvatar(file?: File) {
    if (!supabase || !session || !file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) { setMessage("Usa una foto JPG, PNG o WebP de hasta 2 MB."); return; }
    setBusy(true);
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${session.user.id}/avatar.${extension}`;
    const { error } = await supabase.storage.from("consultant-avatars").upload(path, file, { upsert: true, contentType: file.type });
    if (!error) setAvatarUrl(supabase.storage.from("consultant-avatars").getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`);
    setBusy(false); setMessage(error ? "No se pudo subir la foto. Comprueba que c15 esté instalada." : "Foto cargada. Guarda el perfil para aplicar el cambio.");
  }
  async function uploadPaymentQr(file?: File) {
    if (!session || !file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) { setMessage("Usa un QR claro en JPG, PNG o WebP de hasta 3 MB."); return; }
    setBusy(true); setMessage("");
    try {
      const form = new FormData(); form.set("file", file);
      const response = await fetch("/api/consultant/payment-qr", { method: "POST", headers: { Authorization: "Bearer " + session.access_token }, body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar el QR.");
      setPaymentQrUrl(data.payment_qr_url || "");
      setMessage("Tu QR de pago quedó asociado a tu cuenta y ya se mostrará cuando una clienta te seleccione.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo guardar el QR."); }
    finally { setBusy(false); }
  }
  async function saveEstablishment() {
    if (!session) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/consultant/payment-qr", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ payment_establishment_id: establishmentId.trim(), payment_establishment_name: establishmentName.trim() }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo guardar el establecimiento.");
      setMessage(establishmentId.trim() ? "Establecimiento guardado. Los nuevos pagos podrán generar QR por el total exacto." : "Establecimiento dinámico eliminado; queda disponible el QR de imagen como respaldo.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo guardar el establecimiento."); }
    finally { setBusy(false); }
  }

  return <main className="container section account-page">
    <header className="account-head"><span className="eyebrow">ACCESO PRIVADO</span><h1 className="serif">Espacio de consultoras</h1><p>Tu panel de pedidos y perfil profesional. Las clientas pueden reservar desde el catálogo sin crear una cuenta.</p><Link className="guest-catalog-link" href="/catalogo">Ir al catálogo público <ArrowRight size={14}/></Link></header>
    {!session ? <div className="auth-layout"><aside className="auth-story"><Image src="/jenny-candia-alta.png" alt="Jenny Candia Quiroz, Directora Independiente Yanbal" fill sizes="(max-width:740px) 100vw, 45vw" style={{ objectFit: "cover", objectPosition: "center 28%" }}/><div className="auth-story-copy"><span className="eyebrow">TU NEGOCIO, EN ORDEN</span><h2 className="serif">Un espacio para crecer.</h2><p>Consulta tus pedidos y mantén tu perfil al día.</p></div></aside><section className="auth-card"><span className="auth-welcome"><UserRound size={15}/> ACCESO DE CONSULTORAS</span><h2 className="serif">Bienvenida a tu panel</h2><p className="auth-intro">Las cuentas son privadas y solo se habilitan mediante invitación de la administración.</p>{!supabase && <div className="account-config-note"><ShieldCheck size={18}/><span>El acceso seguro se activa al conectar Supabase.</span></div>}<form onSubmit={signIn} className="auth-form"><label>Correo electrónico<input style={field} type="email" value={email} onChange={event=>setEmail(event.target.value)} required autoComplete="email" disabled={!supabase}/></label><label>Contraseña<input style={field} type="password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={8} autoComplete="current-password" disabled={!supabase}/></label><button type="button" className="forgot-password" disabled={!supabase||busy} onClick={resetPassword}>Olvidé mi contraseña</button><button className="button button-orange auth-submit" disabled={busy||!supabase}>{busy?"Un momento…":"Iniciar sesión"}<ArrowRight size={16}/></button></form>{message&&<p role="status" className="auth-message">{message}</p>}<div className="guest-buy"><span>¿Eres clienta?</span><Link href="/catalogo">Comprar o reservar sin cuenta <ArrowRight size={14}/></Link></div></section></div> : needsPassword ? <div className="auth-layout"><section className="auth-card" style={{gridColumn:"1/-1"}}><span className="auth-welcome"><ShieldCheck size={15}/> ACTIVACIÓN SEGURA</span><h2 className="serif">Crea tu contraseña</h2><p className="auth-intro">Elige una contraseña personal de al menos 10 caracteres para activar tu espacio.</p><form onSubmit={setNewPassword} className="auth-form"><label>Nueva contraseña<input style={field} type="password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={10} autoComplete="new-password"/></label><button className="button button-orange auth-submit" disabled={busy}>{busy?"Guardando…":"Activar mi cuenta"}</button></form>{message&&<p role="status" className="auth-message">{message}</p>}</section></div> : <div className="account-dashboard"><section className="account-profile">{avatarUrl?<img className="avatar avatar-image" src={avatarUrl} alt="Foto de perfil"/>:<div className="avatar">{(name||session.user.email||"J").slice(0,1).toUpperCase()}</div>}<div className="profile-copy"><b>{name||"Cuenta consultora"}</b><p>{session.user.email} · {role === "admin" ? "Superadministración" : role === "consultant" ? "Consultora" : "Acceso restringido"}</p></div><button onClick={signOut}>Cerrar sesión</button></section>
      {loading?<section className="order-history">Cargando tu espacio…</section>:role==="admin"?<section className="order-history"><span className="eyebrow">CONTROL GENERAL</span><h2 className="serif">Administración Jenny</h2><p>Gestiona consultoras y usuarios, reservas, productos y estadísticas de ventas desde el panel central.</p><Link className="button button-orange" href="/admin">Abrir gestión global <ArrowRight size={15}/></Link></section>:role==="consultant"?<section className="order-history"><div className="history-heading"><div><span className="eyebrow">TU ESPACIO PROFESIONAL</span><h2 className="serif">Mis clientas y pedidos</h2></div><Clock3 size={24}/></div><form className="consultant-profile-form" onSubmit={saveProfile}><label>Nombre visible<input style={field} value={name} onChange={event=>setName(event.target.value)} required minLength={2} maxLength={120}/></label><label>Celular<input style={field} value={phone} onChange={event=>setPhone(event.target.value)} maxLength={22}/></label><label>Zona de atención<input style={field} value={zone} onChange={event=>setZone(event.target.value)} maxLength={140}/></label><label>Foto de perfil<input style={field} type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>void uploadAvatar(event.target.files?.[0])}/><small>JPG, PNG o WebP · máximo 2 MB</small></label><div className="consultant-qr-field"><b>QR dinámico de cobro exacto</b><p>El ID de establecimiento lo entrega Red Enlace/ATC al habilitar el QR Simple para tu cuenta BMSC. No es tu número de cuenta.</p><div className="establishment-form"><label>ID de establecimiento ATC<input style={field} inputMode="numeric" pattern="[0-9]{1,20}" value={establishmentId} onChange={event=>setEstablishmentId(event.target.value)} placeholder="Lo asigna ATC" /></label><label>Nombre del establecimiento<input style={field} value={establishmentName} onChange={event=>setEstablishmentName(event.target.value)} maxLength={120} required /></label><button type="button" className="button button-orange" disabled={busy} onClick={()=>void saveEstablishment()}>Guardar datos de cobro</button></div></div><label className="consultant-qr-field">QR fijo de respaldo<input style={field} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{const file=event.target.files?.[0];if(file)void uploadPaymentQr(file);event.currentTarget.value="";}}/><small>Sirve como respaldo si el cobro dinámico no está habilitado. El importe no se codifica dentro de esta imagen.</small>{paymentQrUrl&&<span className="qr-ready">QR fijo configurado</span>}</label><button className="button button-orange" disabled={busy}>Guardar perfil</button></form>{paymentQrUrl&&<div className="consultant-qr-preview"><img src={paymentQrUrl} alt="Tu QR fijo de pago"/><span>QR fijo de respaldo</span></div>}<h3 className="serif consultant-orders-title">Pedidos recibidos</h3>{reservations.length===0?<div className="empty-history">Aún no tienes reservas. Comparte tu enlace de catálogo con tus clientas.</div>:reservations.map(order=><article className="order-card" key={order.reservation_code}><div className="order-title"><b>{order.reservation_code}</b><span>{new Date(order.created_at).toLocaleDateString("es-BO")}</span><em>{order.status==="confirmed"?"Confirmado":order.status==="cancelled"?"Cancelado":"Pendiente"}</em></div><div className="order-lines"><b>{order.customer_name} · {order.customer_phone}</b><span>{order.delivery_zone}</span>{order.reservation_items?.map((item,index)=><span key={index}>{item.quantity} × {item.product_name} · Bs {(item.quantity*item.unit_price).toFixed(2)}</span>)}</div><b className="order-total">Bs {Number(order.total).toFixed(2)} · Pago {order.payment_status==="paid"?"recibido":"pendiente"}</b></article>)}{message&&<p role="status" className="auth-message">{message}</p>}</section>:<section className="order-history"><h2 className="serif">Acceso no habilitado</h2><p>Este espacio está reservado para consultoras invitadas y administración. Contacta a Jenny para revisar la cuenta.</p></section>}</div>}
    <style>{`.account-page{max-width:1120px}.account-head{text-align:center;margin-bottom:34px}.account-head h1{font-size:clamp(44px,6vw,58px);margin:8px}.account-head p{color:#70655e;max-width:640px;margin:auto;line-height:1.7;font-size:13px}.guest-catalog-link{display:inline-flex;align-items:center;gap:5px;margin-top:13px;color:#a74421;font-size:12px;font-weight:700;text-decoration:underline}.auth-layout{display:grid;grid-template-columns:1fr .95fr;max-width:980px;margin:auto;background:white;box-shadow:0 22px 60px #36231814;border:1px solid #eee5df}.auth-story{position:relative;min-height:520px;display:flex;align-items:end;padding:36px;overflow:hidden;background:#4c3226}.auth-story:after{content:'';position:absolute;inset:25% 0 0;background:linear-gradient(transparent,#25140fcf)}.auth-story>img{z-index:0}.auth-story-copy{position:relative;z-index:1;color:#fff}.auth-story-copy .eyebrow{color:#ffd4b7}.auth-story-copy h2{font-size:43px;line-height:1.05;margin:12px 0}.auth-story-copy p{font-size:13px;line-height:1.7;max-width:360px}.auth-card{padding:38px}.auth-welcome{display:flex;align-items:center;gap:7px;color:#a64a2a;font-size:9px;letter-spacing:.12em;margin-top:12px}.auth-card h2{font-size:34px;margin:9px 0 4px}.auth-intro{font-size:12px;color:#786d66;line-height:1.6;margin:0}.account-config-note{display:flex;align-items:flex-start;gap:10px;background:#fff6ef;color:#745446;padding:12px;margin-top:17px;font-size:10px;line-height:1.55}.auth-form{display:grid;gap:14px;margin-top:18px}.auth-form label,.consultant-profile-form label{font-size:11px;color:#554941}.auth-form button.forgot-password{justify-self:end;border:0;background:none;text-decoration:underline;color:#9c4322;font-size:10px;cursor:pointer}.auth-submit{width:100%;margin-top:3px}.auth-message{background:#fff2e9;padding:12px;color:#8e401f;font-size:12px}.guest-buy{border-top:1px solid #eee6e0;margin-top:24px;padding-top:17px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:10px;color:#81746b}.guest-buy a{display:flex;align-items:center;gap:5px;color:#a74421;font-weight:700}.account-dashboard{max-width:930px;margin:auto;background:#fff;border:1px solid #eee5df}.account-profile{display:flex;align-items:center;gap:13px;padding:20px 24px;background:#fff8f2;border-bottom:1px solid #eee5df}.avatar{width:48px;height:48px;border-radius:50%;background:#ffe0c9;color:#aa431f;display:grid;place-items:center;font-family:Georgia,serif;font-size:22px;object-fit:cover}.profile-copy p{margin:4px 0;color:#786d66;font-size:11px}.account-profile>button{margin-left:auto;border:1px solid #ded3cb;background:white;padding:9px 12px;font-size:10px;cursor:pointer}.order-history{padding:25px}.order-history>p{font-size:12px;line-height:1.65;color:#70655e}.history-heading{display:flex;justify-content:space-between;align-items:center;color:#b84d23}.history-heading h2{font-size:33px;color:#292321;margin:6px 0 15px}.consultant-profile-form{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:12px;padding:16px;background:#fffaf6;border:1px solid #efe6df}.consultant-profile-form label{display:block}.consultant-profile-form small{display:block;color:#897d75;font-size:9px;margin-top:5px}.consultant-profile-form .consultant-qr-field{grid-column:1/-1;padding:13px 15px;border:1px solid #e8ddd4;background:#fff;border-radius:10px}.establishment-form{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:12px;margin-top:10px}.establishment-form label{font-size:10px;color:#554941}.consultant-qr-field p{font-size:10px;line-height:1.55;color:#756960}.qr-ready{display:inline-block;margin-top:8px;color:#39734f;font-size:10px;font-weight:700}.consultant-qr-preview{display:flex;align-items:center;gap:12px;margin-top:12px;padding:12px;background:#f8f7f3;border-radius:9px;color:#6f625d;font-size:10px}.consultant-qr-preview img{width:94px;height:94px;object-fit:contain;background:white;border:1px solid #e8e2db;padding:5px}.consultant-orders-title{font-size:27px;margin:25px 0 12px}.empty-history{text-align:center;background:#fff8f2;padding:28px 18px;color:#786d66;font-size:12px}.order-card{border:1px solid #eee3dc;padding:17px;margin:12px 0}.order-title{display:flex;gap:20px;align-items:center;flex-wrap:wrap}.order-title span{font-size:11px;color:#776c65}.order-title em{font-style:normal;color:#a04a23;font-size:10px}.order-lines{display:grid;gap:6px;color:#6f625d;font-size:12px;margin:15px 0}.order-total{color:#b64b21;font-size:13px}@media(max-width:740px){.auth-layout{grid-template-columns:1fr}.auth-story{min-height:280px;padding:24px}.auth-story-copy h2{font-size:35px}.auth-card{padding:25px 20px}.account-profile{align-items:start;flex-wrap:wrap}.order-history{padding:20px 15px}.guest-buy{align-items:flex-start;flex-direction:column}.consultant-profile-form{grid-template-columns:1fr}.establishment-form{grid-template-columns:1fr}.account-profile>button{margin-left:0}}`}</style>
  </main>;
}
