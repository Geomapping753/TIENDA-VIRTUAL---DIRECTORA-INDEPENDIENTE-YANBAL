"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Clipboard, PackageCheck, RefreshCw, UsersRound } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase-browser";

type Inventory = { stock_current: number; stock_reserved: number; stock_minimum: number };
type Product = { id: string; sku: string; name: string; price: number; sale_price: number | null; description: string; categories: { name: string } | null; inventory: Inventory | Inventory[] | null };
type Consultant = { id: string; code: string; display_name: string; phone: string | null; email: string | null; active: boolean; auth_user_id: string | null; payment_qr_url: string | null };
type Reservation = {
  reservation_code: string;
  customer_name: string;
  customer_phone: string;
  delivery_zone: string;
  payment_choice: "qr" | "reserve";
  status: "pending" | "confirmed" | "cancelled";
  payment_status: "pending" | "reported" | "paid" | "rejected";
  total: number;
  created_at: string;
  consultant: { code: string; display_name: string } | null;
  reservation_items: { sku: string; product_name: string; quantity: number; unit_price: number }[];
};
type ConsultantStats = { consultant_code: string; reservation_count: number; pending_count: number; confirmed_sales: number };

const inputStyle = { padding: "10px 12px", border: "1px solid #dfd1c7", background: "#fffaf6", width: "100%", borderRadius: 8 } as const;

export default function Admin() {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Product[]>([]);
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [stats, setStats] = useState<ConsultantStats[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [consultantName, setConsultantName] = useState("");
  const [consultantPhone, setConsultantPhone] = useState("");
  const [consultantEmail, setConsultantEmail] = useState("");
  const [newConsultantCredentials, setNewConsultantCredentials] = useState<{ name: string; email: string; password: string; code: string } | null>(null);
  const [form, setForm] = useState({ sku: "", name: "", category: "Perfumes", regular_price: "", campaign_price: "", stock_current: "0", description: "", image: "/products/aqua-fix.jpg" });

  const fetchData = useCallback(async (activeSession: Session) => {
    setLoading(true);
    const headers = { Authorization: "Bearer " + activeSession.access_token };
    try {
      const productsResponse = await fetch("/api/admin/products", { headers, cache: "no-store" });
      const productsData = await productsResponse.json();
      if (!productsResponse.ok) throw new Error(productsData.error || "No se pudo abrir el panel.");
      setItems(productsData.products || []);
      setStatus("Avisos de stock pendientes: " + (productsData.pendingAlerts || 0));

      const [consultantsResult, reservationsResult] = await Promise.all([
        fetch("/api/admin/consultants", { headers, cache: "no-store" }).then(async (response) => ({ response, data: await response.json() })),
        fetch("/api/admin/reservations", { headers, cache: "no-store" }).then(async (response) => ({ response, data: await response.json() })),
      ]);
      if (consultantsResult.response.ok) setConsultants(consultantsResult.data.consultants || []);
      else setStatus("Aplica supabase/c14_reservations.sql para activar códigos y reservas.");
      if (reservationsResult.response.ok) { setReservations(reservationsResult.data.reservations || []); setStats(reservationsResult.data.stats || []); }
      else setStatus("Aplica supabase/c14_reservations.sql para activar códigos y reservas.");
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "No se pudo cargar el panel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) void fetchData(data.session);
      else setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) void fetchData(nextSession);
      else { setItems([]); setReservations([]); setConsultants([]); setLoading(false); }
    });
    return () => subscription.unsubscribe();
  }, [supabase, fetchData]);

  async function saveStock(item: Product, stock: number) {
    if (!session) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/products", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ product_id: item.id, stock_current: stock, stock_minimum: 2 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo actualizar el stock.");
      setStatus("Existencia actualizada." + (data.noticesSent ? " Avisos enviados: " + data.noticesSent : ""));
      await fetchData(session);
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "No se pudo actualizar."); }
    finally { setBusy(false); }
  }

  async function addProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ ...form, regular_price: Number(form.regular_price), campaign_price: Number(form.campaign_price), stock_current: Number(form.stock_current) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar el producto.");
      setStatus("Producto o combo guardado.");
      setForm({ sku: "", name: "", category: "Perfumes", regular_price: "", campaign_price: "", stock_current: "0", description: "", image: "/products/aqua-fix.jpg" });
      await fetchData(session);
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "No se pudo guardar."); }
    finally { setBusy(false); }
  }

  async function addConsultant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/consultants", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ display_name: consultantName, email: consultantEmail, phone: consultantPhone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo crear el código.");
      setConsultantName("");
      setConsultantPhone("");
      setConsultantEmail("");
      setNewConsultantCredentials({ name: data.consultant.display_name, email: data.consultant.email, password: data.temporaryPassword, code: data.consultant.code });
      setStatus("Cuenta permanente creada para " + data.consultant.display_name + ". Guarda su contraseña temporal ahora.");
      await fetchData(session);
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "No se pudo crear el código."); }
    finally { setBusy(false); }
  }

  async function updateReservation(reservation: Reservation, update: { status?: Reservation["status"]; payment_status?: Reservation["payment_status"] }) {
    if (!session) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/reservations", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ reservation_code: reservation.reservation_code, ...update }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo actualizar la reserva.");
      setStatus("Reserva " + reservation.reservation_code + " actualizada.");
      await fetchData(session);
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "No se pudo actualizar."); }
    finally { setBusy(false); }
  }

  async function copyConsultantLink(code: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/catalogo?consultora=${encodeURIComponent(code)}`);
      setStatus("Enlace de consultora copiado.");
    } catch { setStatus("No se pudo copiar el enlace."); }
  }

  async function toggleConsultant(consultant: Consultant) {
    if (!session) return;
    const response = await fetch("/api/admin/consultants", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ code: consultant.code, active: !consultant.active }) });
    const data = await response.json();
    if (!response.ok) { setStatus(data.error || "No se pudo actualizar la cuenta."); return; }
    setStatus(consultant.active ? "Cuenta de consultora pausada." : "Cuenta de consultora activada.");
    await fetchData(session);
  }

  const consultantStats = consultants.map((consultant) => ({ consultant, summary: stats.find((row) => row.consultant_code === consultant.code) }));

  return <main className="container section admin-page">
    <span className="eyebrow">GESTIÓN DE TIENDA</span>
    <h1 className="serif" style={{ fontSize: 50, margin: "10px 0" }}>Reservas e inventario</h1>
    <p className="admin-intro">Consulta quién atendió cada reserva, comparte códigos con tus consultoras y actualiza las existencias.</p>
    {!supabase ? <div className="admin-notice">Conecta Supabase para activar las reservas y el panel. <Link href="/cuenta">Iniciar sesión →</Link></div> : !session ? <div className="admin-notice">Inicia sesión con tu cuenta administradora. <Link href="/cuenta">Ir a Mi cuenta →</Link><p>El acceso se concede al rol admin en Supabase.</p></div> : <>
      <div className="admin-status" role="status">{loading ? "Actualizando el panel…" : status || "Panel conectado."}<button disabled={loading} type="button" onClick={() => session && void fetchData(session)}><RefreshCw size={14} /> Actualizar</button></div>

      <section className="admin-box">
        <div className="admin-section-heading"><span><UsersRound size={20} /></span><div><h2 className="serif">Usuarios y consultoras</h2><p>Crea una cuenta privada permanente para cada consultora. Entrega sus datos de acceso en privado; podrá cambiar la contraseña temporal al entrar.</p></div></div>
        <form className="consultant-code-form" onSubmit={addConsultant}>
          <label>Nombre de la consultora<input style={inputStyle} required minLength={2} maxLength={120} value={consultantName} onChange={(event) => setConsultantName(event.target.value)} placeholder="Nombre y apellido" /></label>
          <label>Correo para la invitación<input style={inputStyle} required type="email" maxLength={254} value={consultantEmail} onChange={(event) => setConsultantEmail(event.target.value)} placeholder="consultora@correo.com" /></label>
          <label>Celular <span>(opcional)</span><input style={inputStyle} maxLength={22} value={consultantPhone} onChange={(event) => setConsultantPhone(event.target.value)} placeholder="+591…" /></label>
          <button className="button button-orange" disabled={busy}>Crear cuenta de consultora</button>
        </form>
        {newConsultantCredentials && <div className="new-consultant-credentials"><b>Acceso inicial · {newConsultantCredentials.name}</b><span>Correo: <code>{newConsultantCredentials.email}</code></span><span>Contraseña temporal: <code>{newConsultantCredentials.password}</code></span><span>Código de consultora: <code>{newConsultantCredentials.code}</code></span><button type="button" onClick={() => void navigator.clipboard.writeText(`Nombre: ${newConsultantCredentials.name}\nCorreo: ${newConsultantCredentials.email}\nContraseña temporal: ${newConsultantCredentials.password}\nCódigo de consultora: ${newConsultantCredentials.code}`)}>Copiar datos de acceso</button><small>Guárdalos y compártelos de forma privada. La contraseña solo aparece en esta pantalla una vez.</small></div>}
        <div className="consultant-code-list">{consultants.map((consultant) => <article key={consultant.id} className="consultant-code-row"><span className="consultant-avatar">{consultant.display_name.trim().charAt(0).toUpperCase()}</span><div><b>{consultant.display_name}</b><small>{consultant.email || consultant.phone || "Cuenta vinculada"} · {consultant.auth_user_id ? "Cuenta privada vinculada" : "Sin usuario vinculado"}</small></div><code>{consultant.code}</code><button type="button" disabled={!consultant.active} onClick={() => void copyConsultantLink(consultant.code)}><Clipboard size={14} /> Copiar enlace</button><button type="button" onClick={() => void toggleConsultant(consultant)}>{consultant.active ? "Pausar" : "Activar"}</button></article>)}{!loading && consultants.length === 0 && <p className="admin-empty">No hay consultoras todavía. Jenny se asigna como administradora en Supabase durante la activación inicial.</p>}</div>
      </section>

      <section className="admin-box">
        <div className="admin-section-heading"><span><PackageCheck size={20} /></span><div><h2 className="serif">Reservas de clientas</h2><p>Cada reserva incluye un código, el total y la consultora que la atendió.</p></div></div>
        <div className="consultant-stats">{consultantStats.map(({ consultant, summary }) => <article key={consultant.code}><span>{consultant.display_name}</span><b>{summary?.reservation_count || 0} reservas · {summary?.pending_count || 0} pendientes</b><strong>Bs {Number(summary?.confirmed_sales || 0).toFixed(2)}</strong><small>Ventas con pago confirmado · total histórico</small></article>)}</div>
        <div className="reservation-admin-list">{reservations.map((reservation) => <article className="reservation-admin-card" key={reservation.reservation_code}>
          <div className="reservation-admin-top"><div><code>{reservation.reservation_code}</code><span>{new Date(reservation.created_at).toLocaleString("es-BO")}</span></div><strong>Bs {Number(reservation.total).toFixed(2)}</strong></div>
          <div className="reservation-admin-client"><b>{reservation.customer_name}</b><a href={`tel:${reservation.customer_phone}`}>{reservation.customer_phone}</a><span>{reservation.delivery_zone}</span><em><BadgeCheck size={14} /> {reservation.consultant?.display_name || "Sin consultora"} · {reservation.consultant?.code || "—"}</em></div>
          <ul>{reservation.reservation_items?.map((item, index) => <li key={reservation.reservation_code + item.sku + index}>{item.quantity} × {item.product_name} <small>· Bs {(Number(item.unit_price) * item.quantity).toFixed(2)}</small></li>)}</ul>
          <div className="reservation-admin-bottom"><span className={`admin-pill ${reservation.status}`}>{reservation.status === "confirmed" ? "Reserva confirmada" : reservation.status === "cancelled" ? "Cancelada" : "Pendiente de stock"}</span><span className={`admin-pill ${reservation.payment_status}`}>{reservation.payment_status === "paid" ? "Pago confirmado" : reservation.payment_status === "reported" ? "Comprobante por revisar" : reservation.payment_status === "rejected" ? "Pago rechazado" : "Pago pendiente"}</span><div className="reservation-admin-actions">{reservation.status === "pending" && <button type="button" disabled={busy} onClick={() => void updateReservation(reservation, { status: "confirmed" })}>Confirmar reserva</button>}{reservation.payment_status !== "paid" && reservation.payment_choice === "qr" && <button type="button" disabled={busy} onClick={() => void updateReservation(reservation, { payment_status: "paid" })}>Confirmar pago</button>}{reservation.status !== "cancelled" && <button className="cancel-reservation" type="button" disabled={busy} onClick={() => void updateReservation(reservation, { status: "cancelled" })}>Cancelar</button>}</div></div>
        </article>)}{!loading && reservations.length === 0 && <p className="admin-empty">Las nuevas reservas aparecerán aquí cuando una clienta complete el formulario.</p>}</div>
      </section>

      <section className="admin-box"><h2 className="serif">Agregar producto o combo</h2><form className="admin-form" onSubmit={addProduct}><label>Código / SKU<input style={inputStyle} required maxLength={80} value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label><label>Nombre<input style={inputStyle} required maxLength={140} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Categoría<select style={inputStyle} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{["Perfumes", "Maquillaje", "Tratamiento facial", "Joyería", "Cuidado personal", "Protección solar", "Combos"].map((category) => <option key={category}>{category}</option>)}</select></label><label>Precio normal (Bs)<input style={inputStyle} required type="number" min="0.01" step=".01" value={form.regular_price} onChange={(event) => setForm({ ...form, regular_price: event.target.value })} /></label><label>Precio de campaña (Bs)<input style={inputStyle} required type="number" min="0.01" step=".01" value={form.campaign_price} onChange={(event) => setForm({ ...form, campaign_price: event.target.value })} /></label><label>Stock actual<input style={inputStyle} required type="number" min="0" step="1" value={form.stock_current} onChange={(event) => setForm({ ...form, stock_current: event.target.value })} /></label><label className="wide">Descripción<input style={inputStyle} maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label className="wide">Ruta de imagen pública<input style={inputStyle} value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} placeholder="/products/foto.jpg" /></label><button className="button button-orange" disabled={busy}>Guardar producto</button></form></section>

      <section className="admin-box"><div className="inventory-heading"><h2 className="serif">Existencias</h2></div>{loading ? <p>Cargando inventario…</p> : <div className="inventory-list">{items.map((item) => { const inventory = Array.isArray(item.inventory) ? item.inventory[0] : item.inventory; const stock = inventory?.stock_current || 0; const reserved = inventory?.stock_reserved || 0; return <InventoryRow key={item.id} item={item} stock={stock} reserved={reserved} busy={busy} onSave={saveStock} />; })}</div>}</section>
    </>}
        <style>{`.admin-page{max-width:1120px}.admin-intro{max-width:680px;color:#70655e;line-height:1.7;font-size:13px}.admin-notice,.admin-status{background:#fff7f0;border:1px solid #efe1d8;padding:14px 16px;border-radius:10px;color:#69584e;font-size:12px}.admin-status{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:18px 0}.admin-status button,.inventory-heading button{display:inline-flex;align-items:center;gap:6px;border:1px solid #ded1c7;background:#fff;border-radius:8px;padding:8px 11px;color:#51443d;font-size:11px;cursor:pointer}.admin-box{background:#fff;border:1px solid #eee5df;border-radius:16px;padding:24px;margin:18px 0;box-shadow:0 12px 40px #38261c08}.admin-box h2{font-size:28px;margin:0 0 16px}.admin-section-heading{display:flex;align-items:flex-start;gap:12px;margin-bottom:18px}.admin-section-heading>span{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#f8eee7;color:#a64a25;flex:none}.admin-section-heading h2{margin:0}.admin-section-heading p{margin:5px 0 0;color:#766a62;font-size:11px;line-height:1.55}.consultant-code-form{display:grid;grid-template-columns:1.2fr 1fr auto;align-items:end;gap:12px;padding:15px;background:#fcf9f6;border:1px solid #eee7e0;border-radius:12px}.consultant-code-form label{font-size:11px;color:#53473f}.consultant-code-form label span{color:#9a8e85}.consultant-code-form .button{height:39px;white-space:nowrap}.new-consultant-credentials{display:grid;gap:8px;padding:14px;margin-top:12px;background:#f5f8f4;border:1px solid #dce8dc;border-radius:10px;font-size:11px}.new-consultant-credentials code{overflow-wrap:anywhere;color:#87411f}.new-consultant-credentials button{justify-self:start;border:0;border-radius:7px;background:#315d43;color:white;padding:9px 12px;cursor:pointer}.new-consultant-credentials small{font-size:10px;line-height:1.5;color:#70655e}.consultant-code-list{display:grid;gap:8px;margin-top:13px}.consultant-code-row{display:grid;grid-template-columns:36px minmax(0,1fr) auto auto;align-items:center;gap:11px;padding:11px 12px;border:1px solid #f0e9e4;border-radius:10px}.consultant-avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#f4e7dd;color:#9d4723;font-family:Georgia,serif;font-size:16px}.consultant-code-row>div{display:grid;gap:3px}.consultant-code-row b{font-size:11px;color:#382f2a}.consultant-code-row small{font-size:10px;color:#8a7c73}.consultant-code-row code,.reservation-admin-top code{background:#f8f1eb;color:#98451f;padding:5px 8px;border-radius:6px;font-weight:800;letter-spacing:.06em;font-size:11px}.consultant-code-row button,.reservation-admin-actions button{display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid #e4d9d1;background:#fff;border-radius:7px;padding:7px 9px;color:#544941;font-size:10px;cursor:pointer}.consultant-code-row button:hover,.reservation-admin-actions button:hover{border-color:#c88762;color:#98451f}.admin-empty{font-size:11px;color:#81756c;padding:10px}.reservation-admin-list{display:grid;gap:11px}.reservation-admin-card{border:1px solid #eee6df;border-radius:12px;padding:16px}.reservation-admin-top{display:flex;justify-content:space-between;align-items:center;gap:12px}.reservation-admin-top>div{display:flex;align-items:center;gap:10px}.reservation-admin-top span{font-size:10px;color:#8b8078}.reservation-admin-top>strong{font-size:17px;color:#a64822}.reservation-admin-client{display:grid;grid-template-columns:1.1fr auto 1fr;align-items:center;gap:7px 12px;margin:15px 0 10px;font-size:11px}.reservation-admin-client b{color:#30251f}.reservation-admin-client a{color:#56805f}.reservation-admin-client span{color:#7e7269}.reservation-admin-client em{display:flex;align-items:center;gap:5px;grid-column:1/-1;color:#4d7958;font-style:normal}.reservation-admin-card ul{margin:10px 0 14px;padding:10px 0 0 18px;border-top:1px solid #f0e9e4;color:#5e534c;font-size:11px;line-height:1.7}.reservation-admin-card li small{color:#8a7e75}.reservation-admin-bottom{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.admin-pill{border-radius:999px;background:#f3f1ed;color:#62574f;padding:5px 8px;font-size:9px;font-weight:700}.admin-pill.confirmed,.admin-pill.paid{background:#eaf4ed;color:#39724c}.admin-pill.cancelled,.admin-pill.rejected{background:#fff0ed;color:#9e453a}.admin-pill.reported{background:#fff4de;color:#886627}.reservation-admin-actions{display:flex;gap:6px;margin-left:auto}.reservation-admin-actions .cancel-reservation{color:#9a4a43}.admin-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.admin-form label{display:grid;gap:5px;font-size:11px;color:#53473f}.admin-form .wide{grid-column:span 3}.inventory-heading{display:flex;justify-content:space-between;align-items:center}.inventory-heading h2{margin:0 0 14px}.inventory-list{display:grid}.inventory-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:13px;padding:12px 0;border-top:1px solid #eee8e2}.inventory-row>div:first-child{display:grid;gap:4px}.inventory-row b{font-size:11px}.inventory-row small{font-size:9px;color:#82776f}.inventory-row>span{font-size:10px;color:#56805f}.inventory-row>span.empty-stock{color:#a75a42}.stock-edit{display:flex;gap:5px}.stock-edit input{width:58px;border:1px solid #ded3cb;border-radius:6px;padding:6px}.stock-edit button{border:0;border-radius:6px;background:#392920;color:#fff;padding:7px 9px;font-size:10px}.stock-edit button:disabled,.reservation-admin-actions button:disabled,.admin-status button:disabled{opacity:.5;cursor:wait}@media(max-width:720px){.admin-page h1{font-size:42px!important}.admin-box{padding:17px}.consultant-code-form{grid-template-columns:1fr}.consultant-code-row{grid-template-columns:34px minmax(0,1fr) auto}.consultant-code-row button{grid-column:2/-1;justify-self:start}.reservation-admin-client{grid-template-columns:1fr 1fr}.reservation-admin-client span{grid-column:1/-1}.reservation-admin-bottom{align-items:flex-start}.reservation-admin-actions{width:100%;margin:5px 0 0}.reservation-admin-actions button{flex:1}.admin-form{grid-template-columns:1fr 1fr}.admin-form .wide{grid-column:span 2}.inventory-row{grid-template-columns:1fr auto}.inventory-row .stock-edit{grid-column:2;grid-row:1/3}}.consultant-code-form{grid-template-columns:1.1fr 1.3fr 1fr auto}.consultant-code-row{grid-template-columns:36px minmax(0,1fr) auto auto auto}.consultant-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:0 0 16px}.consultant-stats article{display:grid;gap:5px;padding:14px;border:1px solid #eee5df;border-radius:10px;background:#fcfaf8}.consultant-stats span{font-size:11px;color:#69584e}.consultant-stats b{font-size:12px}.consultant-stats strong{font-size:17px;color:#a64822}.consultant-stats small{font-size:9px;color:#8a7c73}@media(max-width:720px){.consultant-code-form{grid-template-columns:1fr}.consultant-code-row{grid-template-columns:34px minmax(0,1fr)}.consultant-code-row code{grid-column:2}.consultant-code-row button{grid-column:2/-1;justify-self:start}}`}</style>
    </main>;
}

function InventoryRow({ item, stock, reserved, busy, onSave }: { item: Product; stock: number; reserved: number; busy: boolean; onSave: (product: Product, nextStock: number) => void }) {
  const [value, setValue] = useState(String(stock));
  return <div className="inventory-row"><div><b>{item.name}</b><small>{item.sku} · {item.categories?.name || "Yanbal"} · precio campaña Bs {Number(item.sale_price || item.price).toFixed(2)}</small></div><span className={stock - reserved > 0 ? "available" : "empty-stock"}>{stock - reserved > 0 ? stock - reserved + " disp." : "Agotado"}{reserved > 0 ? " · " + reserved + " reserv." : ""}</span><div className="stock-edit"><input type="number" min="0" value={value} onChange={(event) => setValue(event.target.value)} /><button disabled={busy} onClick={() => onSave(item, Number(value))}>Guardar</button></div></div>;
}
