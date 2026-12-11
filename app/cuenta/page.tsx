"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, Clock3, Heart, ShieldCheck, UserRound } from "lucide-react";
import { getSupabase } from "@/lib/supabase-browser";

type Order = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  total: number;
  created_at: string;
  order_items: { product_name: string; quantity: number; unit_price: number }[];
};

const field = { width: "100%", padding: "13px 14px", border: "1px solid #e2d3c8", background: "#fffaf6", marginTop: 6 } as const;

export default function Account() {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const loadOrders = useCallback(async (activeSession: Session) => {
    setLoadingOrders(true);
    try {
      const response = await fetch("/api/account/orders", { headers: { Authorization: "Bearer " + activeSession.access_token }, cache: "no-store" });
      if (!response.ok) throw new Error("No pudimos cargar tus pedidos.");
      const result = await response.json();
      setOrders(result.orders || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos cargar tus pedidos.");
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        setName(String(data.session.user.user_metadata?.full_name || ""));
        void loadOrders(data.session);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) void loadOrders(nextSession);
      else { setOrders([]); setName(""); }
    });
    return () => subscription.unsubscribe();
  }, [supabase, loadOrders]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    try {
      if (tab === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
        if (error) throw error;
        setMessage(data.session ? "¡Cuenta creada! Ya puedes guardar tus pedidos." : "Revisa tu correo para confirmar la cuenta y luego inicia sesión.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo completar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!supabase || !email) {
      setMessage("Escribe tu correo y usa «Olvidé mi contraseña» para recibir el enlace.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/cuenta" });
      if (error) throw error;
      setMessage("Te enviamos un enlace para restablecer tu contraseña.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo enviar el enlace.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await supabase?.auth.signOut();
    setMessage("Sesión cerrada.");
  }

  return <main className="container section account-page">
    <header className="account-head">
      <span className="eyebrow">TU ESPACIO PERSONAL</span>
      <h1 className="serif">Mi cuenta</h1>
      <p>No necesitas cuenta para comprar. Si quieres, crea tu perfil gratuito para guardar tus datos y consultar tus pedidos; también puedes seguir como invitada.</p><Link className="guest-catalog-link" href="/catalogo">Seguir al catálogo sin registrarme <ArrowRight size={14}/></Link>
    </header>

    {!session ? <div className="auth-layout">
      <aside className="auth-story">
        <Image src="/jenny-candia-alta.png" alt="Jenny Candia Quiroz, tu asesora Yanbal" fill sizes="(max-width:740px) 100vw, 45vw" style={{ objectFit: "cover", objectPosition: "center 28%" }} />
        <div className="auth-story-copy"><span className="eyebrow">TU BELLEZA, A TU RITMO</span><h2 className="serif">Tus favoritos, siempre contigo.</h2><p>Reúne tus pedidos y recibe atención cercana de Jenny.</p></div>
      </aside>
      <section className="auth-card">
        <div className="auth-tabs" role="tablist" aria-label="Acceso a cuenta">
          <button role="tab" aria-selected={tab === "login"} className={tab === "login" ? "active" : ""} onClick={() => { setTab("login"); setMessage(""); }}>Iniciar sesión</button>
          <button role="tab" aria-selected={tab === "signup"} className={tab === "signup" ? "active" : ""} onClick={() => { setTab("signup"); setMessage(""); }}>Crear cuenta</button>
        </div>
        <span className="auth-welcome"><UserRound size={15} /> {tab === "signup" ? "REGISTRO GRATUITO" : "BIENVENIDA DE NUEVO"}</span>
        <h2 className="serif">{tab === "signup" ? "Crea tu espacio" : "Qué gusto verte"}</h2>
        <p className="auth-intro">{tab === "signup" ? "Opcional: crea un perfil gratuito para guardar tus compras y revisar tu historial. Comprar no requiere registro." : "Inicia sesión solo si quieres volver a tus pedidos y datos guardados. También puedes comprar sin cuenta."}</p>
        {!supabase && <div className="account-config-note"><ShieldCheck size={18} /><span>El registro seguro se activa al conectar la base de datos de la tienda. Mientras tanto, puedes comprar sin crear una cuenta.</span></div>}
        <form onSubmit={submit} className="auth-form">
          {tab === "signup" && <label>Nombre completo<input style={field} value={name} onChange={event => setName(event.target.value)} required minLength={3} maxLength={120} disabled={!supabase} autoComplete="name" /></label>}
          <label>Correo electrónico<input style={field} type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" disabled={!supabase} /></label>
          <label>Contraseña<input style={field} type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={8} autoComplete={tab === "signup" ? "new-password" : "current-password"} disabled={!supabase} /></label>
          {tab === "login" && <button type="button" className="forgot-password" disabled={!supabase || busy} onClick={resetPassword}>Olvidé mi contraseña</button>}
          <button className="button button-orange auth-submit" disabled={busy || !supabase}>{busy ? "Un momento…" : tab === "signup" ? "Crear mi cuenta" : "Iniciar sesión"} <ArrowRight size={16} /></button>
        </form>
        {message && <p role="status" className="auth-message">{message}</p>}
        <div className="guest-buy"><span>¿Prefieres no registrarte?</span><Link href="/catalogo">Comprar como invitada <ArrowRight size={14} /></Link></div>
      </section>
    </div> : <div className="account-dashboard">
      <section className="account-profile">
        <div className="avatar">{(session.user.user_metadata?.full_name || session.user.email || "J").slice(0, 1).toUpperCase()}</div>
        <div className="profile-copy"><b>{session.user.user_metadata?.full_name || "Hola"}</b><p>{session.user.email}</p></div>
        <button onClick={signOut}>Cerrar sesión</button>
      </section>
      <section className="order-history">
        <div className="history-heading"><div><span className="eyebrow">TU ACTIVIDAD</span><h2 className="serif">Mis pedidos</h2></div><Clock3 size={24} /></div>
        {loadingOrders ? <div className="empty-history">Cargando tu historial…</div> : orders.length === 0 ? <div className="empty-history"><Heart size={22} /><h3 className="serif">Todavía no tienes pedidos</h3><p>Cuando realices una compra, podrás ver aquí los productos y el estado de tu pedido.</p><Link href="/catalogo" className="button button-orange">Explorar catálogo</Link></div> : orders.map(order => <article className="order-card" key={order.id}>
          <div className="order-title"><b>Pedido #{order.order_number}</b><span>{new Date(order.created_at).toLocaleDateString("es-BO")}</span><em>{order.status === "confirmed" ? "Confirmado" : order.status === "cancelled" ? "Cancelado" : "Pendiente de confirmación"}</em></div>
          <div className="order-lines">{order.order_items?.map((item, index) => <span key={index}>{item.quantity} × {item.product_name} · Bs {(item.quantity * item.unit_price).toFixed(2)}</span>)}</div>
          <b className="order-total">Total Bs {Number(order.total).toFixed(2)}</b>
        </article>)}
        {message && <p role="status" className="auth-message">{message}</p>}
      </section>
    </div>}

    <style>{`.account-page{max-width:1120px}.account-head{text-align:center;margin-bottom:34px}.account-head h1{font-size:clamp(44px,6vw,58px);margin:8px}.account-head p{color:#70655e;max-width:640px;margin:auto;line-height:1.7;font-size:13px}.guest-catalog-link{display:inline-flex;align-items:center;gap:5px;margin-top:13px;color:#a74421;font-size:12px;font-weight:700;text-decoration:underline}.auth-layout{display:grid;grid-template-columns:1fr .95fr;max-width:980px;margin:auto;background:white;box-shadow:0 22px 60px #36231814;border:1px solid #eee5df}.auth-story{position:relative;min-height:550px;display:flex;align-items:end;padding:36px;overflow:hidden;background:#4c3226}.auth-story:after{content:'';position:absolute;inset:25% 0 0;background:linear-gradient(transparent,#25140fcf)}.auth-story>img{z-index:0}.auth-story-copy{position:relative;z-index:1;color:#fff}.auth-story-copy .eyebrow{color:#ffd4b7}.auth-story-copy h2{font-size:43px;line-height:1.05;margin:12px 0}.auth-story-copy p{font-size:13px;line-height:1.7;max-width:360px}.auth-card{padding:38px}.auth-tabs{display:flex;border-bottom:1px solid #e7dcd3;gap:23px}.auth-tabs button{border:0;background:none;padding:0 0 13px;color:#776b64;font-size:12px;cursor:pointer}.auth-tabs .active{color:#b64b21;border-bottom:2px solid var(--yanbal);font-weight:700}.auth-welcome{display:flex;align-items:center;gap:7px;color:#a64a2a;font-size:9px;letter-spacing:.12em;margin-top:28px}.auth-card h2{font-size:34px;margin:9px 0 4px}.auth-intro{font-size:12px;color:#786d66;line-height:1.6;margin:0}.account-config-note{display:flex;align-items:flex-start;gap:10px;background:#fff6ef;color:#745446;padding:12px;margin-top:17px;font-size:10px;line-height:1.55}.account-config-note svg{flex:0 0 18px;color:#b44b23}.auth-form{display:grid;gap:14px;margin-top:18px}.auth-form label{font-size:11px;color:#554941}.auth-form input:disabled{opacity:.55;cursor:not-allowed}.auth-form button.forgot-password{justify-self:end;border:0;background:none;text-decoration:underline;color:#9c4322;font-size:10px;cursor:pointer}.auth-form button.forgot-password:disabled{opacity:.45;cursor:not-allowed}.auth-submit{width:100%;margin-top:3px}.auth-message{background:#fff2e9;padding:12px;color:#8e401f;font-size:12px}.guest-buy{border-top:1px solid #eee6e0;margin-top:24px;padding-top:17px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:10px;color:#81746b}.guest-buy a{display:flex;align-items:center;gap:5px;color:#a74421;font-weight:700}.account-dashboard{max-width:930px;margin:auto;background:#fff;border:1px solid #eee5df}.account-profile{display:flex;align-items:center;gap:13px;padding:20px 24px;background:#fff8f2;border-bottom:1px solid #eee5df}.avatar{width:46px;height:46px;border-radius:50%;background:#ffe0c9;color:#aa431f;display:grid;place-items:center;font-family:Georgia,serif;font-size:22px}.profile-copy p{margin:4px 0;color:#786d66;font-size:11px}.account-profile>button{margin-left:auto;border:1px solid #ded3cb;background:white;padding:9px 12px;font-size:10px;cursor:pointer}.order-history{padding:25px}.history-heading{display:flex;justify-content:space-between;align-items:center;color:#b84d23}.history-heading h2{font-size:33px;color:#292321;margin:6px 0 15px}.empty-history{text-align:center;background:#fff8f2;padding:34px 18px;color:#786d66;font-size:12px}.empty-history svg{color:#be5426}.empty-history h3{font-size:26px;color:#30251f;margin:9px}.empty-history p{max-width:440px;margin:7px auto 18px;line-height:1.6}.empty-history .button{margin-top:5px}.order-card{border:1px solid #eee3dc;padding:17px;margin:12px 0}.order-title{display:flex;gap:20px;align-items:center;flex-wrap:wrap}.order-title span{font-size:11px;color:#776c65}.order-title em{font-style:normal;color:#a04a23;font-size:10px}.order-lines{display:grid;gap:6px;color:#6f625d;font-size:12px;margin:15px 0}.order-total{color:#b64b21;font-size:13px}@media(max-width:740px){.auth-layout{grid-template-columns:1fr}.auth-story{min-height:280px;padding:24px}.auth-story-copy h2{font-size:35px}.auth-card{padding:25px 20px}.account-profile{align-items:start;flex-wrap:wrap}.order-history{padding:20px 15px}.guest-buy{align-items:flex-start;flex-direction:column}}`}</style>
  </main>;
}
