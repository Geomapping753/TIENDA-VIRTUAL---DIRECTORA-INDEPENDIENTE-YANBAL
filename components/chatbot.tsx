"use client";

import { Bot, Send, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useProducts } from "@/components/use-products";
import { whatsappLink } from "@/components/whatsapp";
import type { Product } from "@/lib/products";

type ChatMessage = {
  from: "bot" | "you";
  text: string;
  items?: Product[];
  action?: { href: string; label: string };
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function answer(question: string, products: Product[]): ChatMessage {
  const q = normalize(question);
  const link = (href: string, label: string) => ({ href, label });

  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches)[.! ]*$/.test(q)) {
    return { from: "bot", text: "¡Hola! Soy el asistente de Jenny ✨ Puedo ayudarte a encontrar productos, revisar precios y orientarte para comprar.", action: link("/catalogo", "Explorar el catálogo") };
  }
  if (/consultora|emprend|vender yanbal|unirme|ingresar a yanbal/.test(q)) {
    return { from: "bot", text: "¡Qué lindo que quieras conocer la oportunidad! Jenny es Directora Independiente y puede contarte los pasos para comenzar, con calma y a tu ritmo.", action: link("/quiero-ser-consultora", "Conocer la oportunidad") };
  }
  if (/cuenta|registr|iniciar sesion|sin cuenta|invitad/.test(q)) {
    return { from: "bot", text: "No necesitas crear una cuenta para comprar. Agrega tus favoritos a la bolsa y continúa como invitada. Si quieres, puedes crear un perfil para guardar tus datos y consultar tu historial.", action: link("/cuenta", "Ver mi perfil opcional") };
  }
  if (/pago|pagar|qr|transfer|deposit/.test(q)) {
    return { from: "bot", text: "Puedes preparar tu pedido sin cuenta. Al finalizar verás los pasos para coordinar el pago y confirmar tu selección con Jenny por WhatsApp.", action: link("/carrito", "Ir a mi bolsa") };
  }
  if (/envio|entrega|reparto|llega a|costo de envio/.test(q)) {
    return { from: "bot", text: "La tienda está enfocada en Santa Cruz de la Sierra. Escríbele a Jenny por WhatsApp para confirmar cobertura, costo y fecha de entrega en tu zona." };
  }
  if (/oferta|descuento|promoci|2 x 1/.test(q)) {
    const offers = products.filter(product => product.badge || product.category === "Combos").slice(0, 4);
    return { from: "bot", text: offers.length ? "Estas son algunas ofertas y sets publicados en el catálogo. Puedes abrir cada producto para ver su precio de campaña:" : "No veo ofertas cargadas en este momento. Jenny puede confirmar las promociones vigentes por WhatsApp.", items: offers, action: link("/ofertas", "Ver todas las ofertas") };
  }

  const categoryIntents: { pattern: RegExp; category: string; label: string }[] = [
    { pattern: /perfume|fragancia|colonia|aroma|olor/, category: "Perfumes", label: "perfumes y fragancias" },
    { pattern: /maquillaje|labial|rimel|pestana|sombras|rubor|esmalte/, category: "Maquillaje", label: "maquillaje" },
    { pattern: /arete|joya|collar|anillo|pulsera|argolla/, category: "Joyería", label: "joyería" },
    { pattern: /protector solar|bloqueador|spf|sol/, category: "Protección solar", label: "protección solar" },
    { pattern: /crema|piel|facial|serum|suero|hidrat|limpieza|antimanchas/, category: "Tratamiento facial", label: "cuidado facial" },
    { pattern: /cuerpo|locion|exfoliante|jabon|manos|biomilk/, category: "Cuidado personal", label: "cuidado personal" },
    { pattern: /combo|set|regalo|pack/, category: "Combos", label: "sets y combos" },
  ];
  const intent = categoryIntents.find(item => item.pattern.test(q));
  if (intent) {
    const matches = products.filter(product => product.category === intent.category).slice(0, 4);
    return { from: "bot", text: matches.length ? "Encontré estas opciones de " + intent.label + ". Los precios corresponden a la campaña publicada:" : "Todavía no veo productos de " + intent.label + " cargados. Jenny puede ayudarte a revisar el catálogo.", items: matches, action: link("/catalogo", "Abrir catálogo") };
  }

  if (/stock|disponible|existencia|hay unidades|agotad/.test(q)) {
    const available = products.filter(product => product.stock > 0).slice(0, 4);
    return available.length
      ? { from: "bot", text: "Estas unidades aparecen disponibles ahora. Escríbele a Jenny para confirmar antes de coordinar tu pedido:", items: available }
      : { from: "bot", text: "El catálogo no muestra unidades confirmadas en línea ahora mismo. Eso no siempre significa que el producto esté agotado; Jenny puede verificarlo por WhatsApp." };
  }

  const ignored = new Set(["busco", "quiero", "tienes", "tienen", "disponible", "stock", "producto", "precio", "cuanto", "cual", "favor", "favorito", "recomienda", "recomiendame", "para", "con", "una", "unos", "unas", "que", "como", "por", "hay"]);
  const words = q.split(/[^a-z0-9]+/).filter(word => word.length > 2 && !ignored.has(word));
  const matches = products
    .map(product => {
      const searchable = normalize(product.name + " " + product.category + " " + product.description + " " + product.sku);
      const score = words.reduce((total, word) => total + (searchable.includes(word) ? (normalize(product.name).includes(word) ? 3 : 1) : 0), 0);
      return { product, score };
    })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(result => result.product);

  if (matches.length) {
    return { from: "bot", text: "Encontré estas coincidencias. El precio de campaña aparece en cada tarjeta; el stock que requiere confirmación puedes consultarlo con Jenny:", items: matches };
  }
  return { from: "bot", text: "Aún no encuentro eso en el catálogo. Prueba con “perfume”, “maquillaje”, “ofertas” o pregúntame cómo comprar sin cuenta. Si prefieres, Jenny te ayuda por WhatsApp." };
}

export function Chatbot() {
  const { items } = useProducts();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { from: "bot", text: "¡Hola! ✨ Soy la asesora virtual de Jenny. Puedo recomendarte productos, buscar en el catálogo y explicarte cómo comprar sin cuenta." },
  ]);

  function send(text = query) {
    const question = text.trim();
    if (!question) return;
    setMessages(current => [...current, { from: "you", text: question }, answer(question, items)]);
    setQuery("");
  }

  return <div className="chatbot-root">
    <button className="chatbot-launch" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="jenny-store-chat" aria-label={open ? "Cerrar asistente de tienda" : "Abrir asistente de tienda"}>
      {open ? <X size={20} /> : <Bot size={23} />}
      <span>{open ? "Cerrar" : "Asistente de tienda"}</span>
    </button>
    {open && <section id="jenny-store-chat" className="chat-panel" aria-label="Asistente inteligente de compras">
      <header><div className="chat-avatar"><Bot size={20}/></div><div className="chat-title"><b>Asistente de Jenny</b><small>Catálogo, precios y ayuda para comprar</small></div><span className="online"><i/> EN LÍNEA</span></header>
      <div className="chat-messages">{messages.map((message, index) => <div key={index} className={"chat-msg " + message.from}>
        <p>{message.text}</p>
        {message.items?.map(product => <Link className="chat-product" href={"/producto/" + product.id} key={product.id}>
          <b>{product.name}</b><span>Bs {product.price.toFixed(2)} · {product.stock > 0 ? "Disponible" : "Stock por confirmar"}</span>
        </Link>)}
        {message.action && <Link className="chat-action" href={message.action.href}>{message.action.label} ↗</Link>}
      </div>)}</div>
      <div className="quick-prompts"><button onClick={() => send("Recomiéndame un perfume")}>Perfumes</button><button onClick={() => send("¿Puedo comprar sin cuenta?")}>Comprar sin cuenta</button><button onClick={() => send("Quiero ser consultora")}>Emprender</button></div>
      <form className="chat-input" onSubmit={event => { event.preventDefault(); send(); }}><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Pregunta por productos o tu pedido…" aria-label="Escribe tu pregunta"/><button type="submit" aria-label="Enviar pregunta"><Send size={17}/></button></form>
      <a className="chat-whatsapp" href={whatsappLink("¡Hola Jenny! ✨ Necesito ayuda con una recomendación o mi pedido.")} target="_blank" rel="noreferrer">¿Prefieres hablar con Jenny? <b>WhatsApp ↗</b></a>
    </section>}
    <style>{".chatbot-root{position:fixed;left:16px;bottom:18px;z-index:55;font-family:Arial,sans-serif}.chatbot-launch{width:50px;height:50px;display:flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:28px;background:#30251f;color:#fff;padding:0 14px;box-shadow:0 8px 25px #0003;cursor:pointer;transition:width .18s,background .18s}.chatbot-launch:hover{width:174px;justify-content:flex-start;background:#49352c}.chatbot-launch span{font-size:11px;white-space:nowrap;display:none}.chatbot-launch:hover span{display:inline}.chat-panel{position:absolute;bottom:61px;left:0;width:min(365px,calc(100vw - 32px));height:min(500px,calc(100dvh - 110px));min-height:360px;background:#fff;box-shadow:0 16px 55px #0003;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;border:1px solid #eadfd8}.chat-panel header{background:#f36d21;color:#fff;padding:13px;display:flex;align-items:center;gap:9px}.chat-avatar{width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:#ffffff2c}.chat-title{display:grid;gap:4px;flex:1}.chat-title b{font-size:13px}.chat-title small{font-size:9px;color:#fff0e4}.online{display:flex;align-items:center;gap:5px;font-size:8px;letter-spacing:.06em;background:#ffffff27;padding:6px 7px;border-radius:12px}.online i{width:6px;height:6px;background:#b9f4c8;border-radius:50%}.chat-messages{flex:1;overflow:auto;padding:12px;background:#fffaf7;display:flex;flex-direction:column;gap:9px}.chat-msg{max-width:92%}.chat-msg p{white-space:pre-line;margin:0;padding:10px 12px;border-radius:11px;background:#fff;border:1px solid #f0e6df;font-size:11px;line-height:1.5;color:#463b35}.chat-msg.you{align-self:flex-end}.chat-msg.you p{background:#fce1cd;border-color:#fce1cd}.chat-product{display:grid;background:#fff;border:1px solid #eee1d7;padding:8px;margin-top:5px;border-radius:8px;font-size:10px;gap:4px}.chat-product span{color:#7a7069}.chat-action{display:inline-flex;margin:7px 0 2px;padding:7px 10px;background:#fff1e8;color:#a54420;border-radius:18px;font-size:10px;font-weight:700}.quick-prompts{display:flex;gap:6px;padding:8px 10px;overflow-x:auto;scrollbar-width:none}.quick-prompts button{flex:none;border:1px solid #e7c2aa;background:#fff8f2;color:#9b401d;border-radius:15px;padding:6px 9px;font-size:9px;cursor:pointer}.chat-input{display:flex;gap:5px;padding:8px 10px;border-top:1px solid #efe5de}.chat-input input{flex:1;min-width:0;border:0;outline:0;padding:8px;font-size:12px}.chat-input button{width:34px;height:34px;flex:none;border:0;background:#f36d21;color:#fff;border-radius:50%;display:grid;place-items:center;cursor:pointer}.chat-whatsapp{padding:9px;text-align:center;font-size:10px;color:#397b56;border-top:1px solid #efe5de}.chat-whatsapp b{color:#16804c}@media(max-width:480px){.chatbot-root{left:12px;bottom:16px}.chatbot-launch{width:48px;height:48px;padding:0}.chatbot-launch:hover{width:48px;justify-content:center}.chatbot-launch span{display:none}.chat-panel{bottom:58px;left:0;width:calc(100vw - 24px);height:min(72dvh,500px);min-height:340px}.chat-panel header{padding:11px}.chat-messages{padding:10px}.quick-prompts{padding:7px 9px}}"}</style>
  </div>;
}