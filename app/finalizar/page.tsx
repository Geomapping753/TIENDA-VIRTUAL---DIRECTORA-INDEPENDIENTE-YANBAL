"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, Clipboard, LockKeyhole, PackageCheck, QrCode, CircleCheck } from "lucide-react";
import { useCart } from "@/components/cart";
import { whatsappLink } from "@/components/whatsapp";

type Reservation = {
  reservation_code: string;
  total: number;
  consultant_name: string;
  payment_choice: "qr" | "reserve";
  items_summary: string;
  payment_qr_url: string | null;
  payment_qr_data: string | null;
  payment_qr_expires_at: string | null;
  payment_dynamic: boolean;
  payment_automatic_confirmation: boolean;
  notification_emails: { customer: boolean; consultant: boolean };
  payment_status?: string;
};
type Consultant = { code: string; display_name: string; payment_qr_url: string | null };

const fieldStyle = {
  display: "block",
  width: "100%",
  padding: "12px 13px",
  border: "1px solid #ded3cb",
  background: "#fffaf6",
  marginTop: 6,
  borderRadius: 8,
} as const;

export default function Checkout() {
  const cart = useCart();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [zone, setZone] = useState("");
  const [email, setEmail] = useState("");
  const [consultantCode, setConsultantCode] = useState("");
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [paymentChoice, setPaymentChoice] = useState<"qr" | "reserve">("qr");
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("pending");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("consultora");
    fetch("/api/consultants", { cache: "no-store" }).then((response) => response.json()).then((data) => {
      const options = (data.consultants || []) as Consultant[];
      setConsultants(options);
      const matched = code ? options.find((item) => item.code.toUpperCase() === code.toUpperCase()) : undefined;
      setConsultantCode(matched?.code || options[0]?.code || "");
    }).catch(() => setConsultants([]));
  }, []);

  const summary = useMemo(() => cart.lines.map((line) =>
    `${line.quantity} × ${line.product.name} (cód. ${line.product.sku})`,
  ).join("\n"), [cart.lines]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: fullName,
          customer_phone: phone,
          customer_email: email,
          delivery_zone: zone,
          consultant_code: consultantCode,
          payment_choice: paymentChoice,
          items: cart.lines.map((line) => ({ sku: line.product.sku, quantity: line.quantity })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar la reserva.");
      setReservation({ ...(data as Omit<Reservation, "items_summary">), items_summary: summary });
      cart.clear();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo registrar la reserva.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!reservation || reservation.payment_choice !== "qr") return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(`/api/payments/status?code=${encodeURIComponent(reservation.reservation_code)}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setPaymentStatus(data.payment_status || "pending");
      } catch { /* Keep the last known status while offline. */ }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [reservation]);
  async function copyCode() {
    if (!reservation) return;
    try {
      await navigator.clipboard.writeText(reservation.reservation_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const message = reservation
    ? `Hola ${reservation.consultant_name} ✨ Mi reserva es ${reservation.reservation_code}.\n${reservation.items_summary}\nTotal: Bs ${reservation.total.toFixed(2)}.\n${reservation.payment_choice === "qr" ? "Te enviaré el comprobante cuando confirme que mi banco muestra el monto correcto." : "Quiero reservar y coordinar el pago contigo."}`
    : "";

  return <main className="container section checkout-page">
    <Link className="checkout-back" href="/carrito"><ArrowLeft size={15} /> Volver a mi bolsa</Link>
    <header className="checkout-head">
      <span className="eyebrow">RESERVA Y PAGO</span>
      <h1 className="serif">Un paso más, con calma</h1>
      <p>Tu reserva quedará asociada a tu consultora. Revisa los datos antes de continuar.</p>
    </header>

    {reservation ? <div className="reservation-result">
      <section className="reservation-confirmation">
        <span className={paymentStatus === "paid" ? "reservation-success-icon payment-paid" : "reservation-success-icon"}>{paymentStatus === "paid" ? <CircleCheck size={25} /> : <PackageCheck size={25} />}</span>
        <span className={paymentStatus === "paid" ? "eyebrow payment-paid-text" : "eyebrow"}>{paymentStatus === "paid" ? "PAGO CONFIRMADO" : "RESERVA REGISTRADA"}</span>
        <h2 className="serif">{paymentStatus === "paid" ? "¡Compra pagada!" : "Guarda este código"}</h2>
        <p>Tu solicitud quedó asociada a <b>{reservation.consultant_name}</b>. {paymentStatus === "paid" ? "Tu pago fue verificado. Tu consultora coordinará la entrega." : "Ella confirmará el pago y coordinará la entrega."}</p>
        <p className="checkout-email-status">{reservation.notification_emails?.customer && reservation.notification_emails?.consultant ? "Enviamos el detalle del pedido a tu correo y avisamos a tu consultora." : reservation.notification_emails?.customer ? "Enviamos el detalle a tu correo. La consultora recibirá el aviso en su panel." : "El pedido quedó guardado, pero el correo no pudo enviarse. Conserva este código y contacta a tu consultora."}</p>
        <button className="reservation-code" type="button" onClick={copyCode} aria-label="Copiar código de reserva">
          <span>{reservation.reservation_code}</span><Clipboard size={17} />
        </button>
        <small className="copy-note">{copied ? "Código copiado" : "Comparte este código para consultar tu reserva"}</small>
        <div className="reservation-total"><span>Total de la reserva</span><b>Bs {reservation.total.toFixed(2)}</b></div>
        <p className="reservation-attribution"><BadgeCheck size={16} /> Consultora: {reservation.consultant_name}</p>

        {reservation.payment_choice === "qr" ? <section className="mercantil-payment">
          <div className="mercantil-label"><QrCode size={18} /><span><b>{reservation.payment_dynamic ? "QR de pago por el monto exacto" : "Pago con Yape"}</b><small>{reservation.payment_dynamic ? "Escanea para pagar esta reserva" : "Escribe en Yape el total de esta reserva"} · {reservation.consultant_name}</small></span><strong>Bs {reservation.total.toFixed(2)}</strong></div>
          {reservation.payment_qr_data ? <div className="mercantil-qr-image yape-qr"><img src={`data:image/png;base64,${reservation.payment_qr_data}`} alt={`QR de pago por Bs ${reservation.total.toFixed(2)}`} /></div> : <div className="mercantil-qr-image yape-qr"><Image src="/pagos/yape-qr.png" alt="QR fijo de Yape de Jenny Candia Quiroz" width={600} height={800} priority sizes="(max-width:680px) 78vw, 340px" /></div>}
          <p className="mercantil-check"><LockKeyhole size={15} /> {reservation.payment_dynamic ? `Este QR se generó por Bs ${reservation.total.toFixed(2)}.${reservation.payment_qr_expires_at ? ` Vence ${new Date(reservation.payment_qr_expires_at).toLocaleString("es-BO")}.` : ""} ${reservation.payment_automatic_confirmation ? "El pago se confirmará automáticamente." : "La consultora debe verificar el pago."}` : `Este es un QR fijo de Yape. Ingresa exactamente Bs ${reservation.total.toFixed(2)} en la app y confirma que el destinatario sea Jenny Candia Quiroz. La consultora verificará el pago.`}</p>
        </section> : <div className="reserve-later-note"><PackageCheck size={19} /><span><b>Elegiste reservar y pagar luego.</b><small>Tu solicitud queda pendiente hasta que la consultora confirme disponibilidad y coordine el pago.</small></span></div>}

        <a className="button button-orange reservation-whatsapp" href={whatsappLink(message)} target="_blank" rel="noreferrer">
          {reservation.payment_choice === "qr" ? "Enviar código y comprobante por WhatsApp ↗" : "Coordinar mi reserva por WhatsApp ↗"}
        </a>
        <Link className="reservation-continue" href="/catalogo">Seguir viendo productos</Link>
      </section>
      <aside className="reservation-summary"><h2 className="serif">Tu selección</h2>{reservation.items_summary.split("\n").filter(Boolean).map((line) => <p key={line}>{line}</p>)}<hr/><b>Total Bs {reservation.total.toFixed(2)}</b></aside>
    </div> : cart.lines.length === 0 ? <div className="checkout-empty"><p>Tu bolsa está vacía.</p><Link className="button button-orange" href="/catalogo">Volver al catálogo</Link></div> : <div className="checkout-layout">
      <form className="checkout-form" onSubmit={submit}>
        <div><span className="checkout-step">01</span><h2 className="serif">Tus datos de contacto</h2><p className="checkout-helper">No necesitas crear una cuenta. Usaremos estos datos solo para coordinar la reserva.</p></div>
        <label>Nombre completo<input autoComplete="name" style={fieldStyle} required minLength={2} maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
        <label>Celular<input autoComplete="tel" inputMode="tel" style={fieldStyle} required pattern="[0-9+() -]{7,22}" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+591 7XX XXXXX" /></label>
        <label>Zona o barrio<input style={fieldStyle} required minLength={2} maxLength={140} value={zone} onChange={(event) => setZone(event.target.value)} placeholder="Ej. Equipetrol, Centro…" /></label>
        <label>Correo electrónico<input autoComplete="email" type="email" style={fieldStyle} required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" /><small>Te enviaremos el resumen y el estado de tu pedido.</small></label>
        <label>¿Qué consultora te recomendó?<select style={fieldStyle} required value={consultantCode} onChange={(event) => setConsultantCode(event.target.value)}><option value="" disabled>Selecciona una consultora</option>{consultants.map((consultant) => <option key={consultant.code} value={consultant.code}>{consultant.display_name}</option>)}</select></label>

        <div className="checkout-divider" />
        <div><span className="checkout-step">02</span><h2 className="serif">¿Cómo quieres continuar?</h2><p className="checkout-helper">La reserva queda pendiente de confirmación de stock.</p></div>
        <div className="checkout-options">
          <label className={paymentChoice === "qr" ? "checkout-option selected" : "checkout-option"}>
            <input type="radio" name="paymentChoice" value="qr" checked={paymentChoice === "qr"} onChange={() => setPaymentChoice("qr")} />
            <QrCode size={20} /><span><b>Continuar al QR</b><small>Mostramos el QR asociado a la consultora seleccionada.</small></span>
          </label>
          <label className={paymentChoice === "reserve" ? "checkout-option selected" : "checkout-option"}>
            <input type="radio" name="paymentChoice" value="reserve" checked={paymentChoice === "reserve"} onChange={() => setPaymentChoice("reserve")} />
            <PackageCheck size={20} /><span><b>Reservar y coordinar luego</b><small>Guarda tu solicitud y habla con tu consultora antes de pagar.</small></span>
          </label>
        </div>
        <p className="checkout-disclaimer">La reserva se vincula a la consultora que selecciones. Ella verá el pedido en su panel y confirmará disponibilidad y pago.</p>
        {error && <p role="alert" className="checkout-error">{error}</p>}
        <button className="button button-orange checkout-submit" disabled={busy}>{busy ? "Guardando tu reserva…" : paymentChoice === "qr" ? "Crear reserva y ver QR" : "Guardar mi reserva"}</button>
      </form>
      <aside className="checkout-summary"><span className="eyebrow">RESUMEN</span><h2 className="serif">Tu bolsa</h2>{cart.lines.map((line) => <p key={line.product.id}><span>{line.quantity} × {line.product.name}<small>Cód. {line.product.sku}</small></span><b>Bs {(line.quantity * line.product.price).toFixed(2)}</b></p>)}<hr/><div className="checkout-grand-total"><span>Total</span><b>Bs {cart.total.toFixed(2)}</b></div><small className="checkout-secure"><LockKeyhole size={14} /> Tus datos se envían de forma segura para registrar la reserva.</small></aside>
    </div>}

    <style>{`.checkout-page{max-width:1120px}.checkout-back{display:inline-flex;align-items:center;gap:7px;color:#756860;font-size:12px}.checkout-back:hover{color:#a94621}.checkout-head{text-align:center;margin:25px 0 34px}.checkout-head h1{font-size:clamp(40px,6vw,56px);margin:8px 0}.checkout-head p{font-size:13px;color:#746961;line-height:1.6;margin:0}.checkout-layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(290px,.75fr);align-items:start;gap:26px;max-width:1040px;margin:auto}.checkout-form,.checkout-summary,.reservation-confirmation,.reservation-summary{background:#fff;border:1px solid #eee5df;border-radius:18px;box-shadow:0 16px 45px #38261c0b}.checkout-form{display:grid;gap:16px;padding:30px}.checkout-form h2,.checkout-summary h2,.reservation-confirmation h2,.reservation-summary h2{font-size:28px;margin:5px 0}.checkout-form label{font-size:12px;color:#4f443e}.checkout-step{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#f8eee7;color:#a54a23;font-weight:800;font-size:10px}.checkout-helper{font-size:11px;color:#81766e;line-height:1.55;margin:5px 0 0}.optional-label{font-size:10px;color:#a99a90}.checkout-divider{height:1px;background:#eee5df;margin:3px 0}.checkout-options{display:grid;gap:9px}.checkout-option{display:grid;grid-template-columns:18px 21px 1fr;align-items:start;gap:10px;padding:14px;border:1px solid #e8ded7;border-radius:12px;cursor:pointer}.checkout-option.selected{border-color:#c66d43;background:#fffaf6;box-shadow:0 0 0 2px #c66d4312}.checkout-option input{accent-color:#b24c23;margin:3px 0}.checkout-option>svg{color:#a64a25}.checkout-option span{display:grid;gap:4px}.checkout-option b{font-size:12px;color:#30251f}.checkout-option small{font-size:10px;color:#766a62;line-height:1.45}.checkout-disclaimer{font-size:10px;line-height:1.55;color:#796d65;background:#f8f5f2;padding:12px;border-radius:9px;margin:0}.checkout-error{color:#9d332b;background:#fff0ed;padding:12px;border-radius:8px;font-size:12px;margin:0}.checkout-submit{width:100%;justify-content:center}.checkout-summary,.reservation-summary{padding:24px;position:sticky;top:110px}.checkout-summary h2,.reservation-summary h2{font-size:29px}.checkout-summary>p,.reservation-summary>p{display:flex;justify-content:space-between;gap:12px;font-size:11px;line-height:1.5;color:#5f554e}.checkout-summary>p span{max-width:65%}.checkout-summary>p small{display:block;color:#9b8d83}.checkout-summary>p>b{white-space:nowrap;color:#44362f}.checkout-summary hr,.reservation-summary hr{width:100%;border:0;border-top:1px solid #eee5df}.checkout-grand-total{display:flex;justify-content:space-between;align-items:center}.checkout-grand-total b,.reservation-summary>b{font-size:21px;color:#a94621}.checkout-secure{display:flex;align-items:flex-start;gap:6px;margin-top:16px;color:#8a7c73;font-size:10px;line-height:1.45}.checkout-secure svg{flex:none}.checkout-empty{text-align:center;max-width:560px;margin:auto;background:white;border-radius:16px;padding:40px}.reservation-result{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);gap:22px;max-width:1040px;margin:auto}.reservation-confirmation{padding:30px}.reservation-success-icon{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#e9f3ed;color:#347651;margin-bottom:17px}.reservation-confirmation>p{color:#6e625a;font-size:12px;line-height:1.6}.payment-paid{background:#e6f5ea;color:#218447}.payment-paid-text{color:#218447}.reservation-code{display:flex;align-items:center;justify-content:space-between;gap:20px;width:100%;background:#fcf8f4;border:1px dashed #bd7856;border-radius:11px;padding:16px 18px;color:#8f3f20;font-size:23px;font-weight:800;letter-spacing:.12em;cursor:pointer}.copy-note{display:block;margin-top:6px;color:#93867d;font-size:10px}.reservation-total{display:flex;justify-content:space-between;align-items:center;margin-top:19px;padding:15px 0;border-bottom:1px solid #eee5df}.reservation-total span{font-size:12px;color:#786d65}.reservation-total b{font-size:21px;color:#a94621}.reservation-attribution{display:flex;align-items:center;gap:7px;color:#467753!important}.mercantil-payment{margin-top:22px;padding:16px;border:1px solid #e9e3dc;border-radius:14px;background:#fffdfb}.mercantil-label{display:grid;grid-template-columns:21px 1fr auto;align-items:center;gap:9px}.mercantil-label>svg{color:#39734f}.mercantil-label span{display:grid;gap:3px}.mercantil-label b{font-size:12px;color:#30251f}.mercantil-label small{font-size:10px;color:#857970}.mercantil-label strong{font-size:14px;color:#a94621;white-space:nowrap}.mercantil-qr-image{width:min(100%,320px);margin:13px auto 5px;background:#fff;padding:9px;border:1px solid #f0ece7;border-radius:8px}.mercantil-qr-image img{display:block;width:100%;height:auto}.yape-qr{width:min(100%,300px)}.mercantil-check{display:flex;align-items:flex-start;gap:7px;background:#f7f4ef;padding:11px;border-radius:8px;color:#5d524a!important;font-size:10px!important}.mercantil-check svg{flex:none;color:#82745e}.mercantil-note{font-size:10px!important;color:#8a7b70!important}.reserve-later-note{display:flex;align-items:flex-start;gap:10px;background:#f2f7f2;padding:14px;border-radius:10px;color:#3f7653;margin-top:20px}.reserve-later-note svg{flex:none}.reserve-later-note span{display:grid;gap:5px}.reserve-later-note b{font-size:11px}.reserve-later-note small{font-size:10px;line-height:1.5}.reservation-whatsapp{width:100%;justify-content:center;margin-top:20px}.reservation-continue{display:block;text-align:center;font-size:11px;color:#81746b;text-decoration:underline;margin-top:13px}@media(max-width:760px){.checkout-layout,.reservation-result{grid-template-columns:1fr;gap:14px}.checkout-form{padding:21px}.checkout-summary,.reservation-summary{position:static;padding:19px}.reservation-confirmation{padding:22px}.checkout-head{margin:21px 0 24px}.reservation-code{font-size:20px}.mercantil-label{grid-template-columns:20px 1fr}.mercantil-label strong{grid-column:2;justify-self:start;font-size:16px}.mercantil-payment{padding:12px}}`}</style>
  </main>;
}
