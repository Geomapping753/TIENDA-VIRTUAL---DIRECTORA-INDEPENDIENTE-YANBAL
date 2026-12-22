export type EmailOrderItem = { product_name: string; quantity: number; unit_price: number };
export type OrderEmailDetails = {
  reservationCode: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string;
  deliveryZone: string;
  consultantName: string;
  consultantEmail: string | null;
  total: number;
  paymentChoice: "qr" | "reserve";
  paymentStatus: "pending" | "paid";
  items: EmailOrderItem[];
};

function esc(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function html(details: OrderEmailDetails, audience: "customer" | "consultant", paid: boolean) {
  const name = audience === "customer" ? details.customerName : details.consultantName;
  const heading = paid ? "Pago confirmado" : details.paymentChoice === "qr" ? "Recibimos tu pedido" : "Recibimos tu reserva";
  const rows = details.items.map((item) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee8e2">${item.quantity} × ${esc(item.product_name)}</td><td style="padding:10px 0;border-bottom:1px solid #eee8e2;text-align:right;white-space:nowrap">Bs ${(item.quantity * Number(item.unit_price)).toFixed(2)}</td></tr>`).join("");
  const intro = paid
    ? audience === "customer" ? "Tu pago fue confirmado y la consultora recibió la notificación." : `${esc(details.customerName)} pagó su pedido. El sistema registró la confirmación.`
    : audience === "customer" ? details.paymentChoice === "qr" ? "Gracias por tu pedido. La solicitud está registrada; el pago se confirmará cuando el banco lo notifique." : "Gracias por tu reserva. La consultora revisará la disponibilidad y coordinará contigo."
      : `${esc(details.customerName)} registró ${details.paymentChoice === "qr" ? "un pedido con pago QR pendiente" : "una reserva"}. Revisa los detalles y contacta a tu clienta.`;
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f7f4f0;font-family:Arial,sans-serif;color:#302821"><div style="max-width:620px;margin:24px auto;padding:28px;background:#fff;border:1px solid #eee5df;border-radius:14px"><p style="margin:0;color:#a64a25;font-size:12px;letter-spacing:1px;font-weight:bold">YANBAL · PEDIDO ${esc(details.reservationCode)}</p><h1 style="font-family:Georgia,serif;font-size:28px;margin:12px 0">${heading}</h1><p style="font-size:14px;line-height:1.6">Hola ${esc(name)}, ${intro}</p><div style="margin:20px 0;padding:14px;background:#fff8f2;border-radius:9px"><b>Consultora:</b> ${esc(details.consultantName)}<br/><b>Código:</b> ${esc(details.reservationCode)}<br/><b>Zona:</b> ${esc(details.deliveryZone)}</div><table style="width:100%;border-collapse:collapse;font-size:14px">${rows}<tr><td style="padding-top:15px;font-weight:bold">Total</td><td style="padding-top:15px;text-align:right;font-size:18px;font-weight:bold;color:#a64a25">Bs ${Number(details.total).toFixed(2)}</td></tr></table><p style="font-size:12px;line-height:1.6;color:#756960;margin-top:20px">${paid ? "Guarda este correo como constancia de la confirmación." : details.paymentChoice === "qr" ? "No vuelvas a pagar si ya completaste el pago. La confirmación puede tardar unos momentos." : "La reserva no descuenta ni cobra el importe hasta que coordines con tu consultora."}</p><hr style="border:0;border-top:1px solid #eee8e2;margin:22px 0"/><p style="font-size:11px;color:#8a7b70;margin:0">Mercantil Santa Cruz · Venta directa Yanbal</p></div></body></html>`;
}

async function send(to: string | null, subject: string, body: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!to || !key || !from) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html: body }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch { return false; }
}

export async function sendOrderReceivedEmails(details: OrderEmailDetails) {
  const subject = details.paymentChoice === "qr" ? `Pedido ${details.reservationCode} recibido · pago pendiente` : `Reserva ${details.reservationCode} recibida`;
  const [customer, consultant] = await Promise.all([
    send(details.customerEmail, subject, html(details, "customer", false)),
    send(details.consultantEmail, `Nuevo pedido de ${details.customerName} · ${details.reservationCode}`, html(details, "consultant", false)),
  ]);
  return { customer, consultant };
}

export async function sendPaymentConfirmedEmails(details: OrderEmailDetails) {
  const [customer, consultant] = await Promise.all([
    send(details.customerEmail, `Pago confirmado · ${details.reservationCode}`, html(details, "customer", true)),
    send(details.consultantEmail, `Pago confirmado de ${details.customerName} · ${details.reservationCode}`, html(details, "consultant", true)),
  ]);
  return { customer, consultant };
}
