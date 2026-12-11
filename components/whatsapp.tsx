"use client";

const phone = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "59175504417").replace(/\D/g, "");

export function whatsappLink(message: string) {
  return "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
}

function WhatsAppMark() {
  return <svg aria-hidden="true" viewBox="0 0 32 32" width="25" height="25" fill="none">
    <path d="M16 3.1A12.7 12.7 0 0 0 5.05 22.2L3.4 28.5l6.48-1.7A12.7 12.7 0 1 0 16 3.1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
    <path d="M12.15 9.15c-.28-.62-.58-.63-.85-.64h-.72c-.25 0-.66.1-1 .47-.34.37-1.3 1.27-1.3 3.1 0 1.84 1.33 3.61 1.52 3.86.18.25 2.6 4.16 6.42 5.66 3.18 1.25 3.83 1 4.52.93.69-.06 2.23-.9 2.55-1.77.31-.87.31-1.62.22-1.77-.09-.16-.34-.25-.72-.44-.38-.19-2.23-1.1-2.58-1.22-.34-.12-.59-.19-.84.19-.25.37-.97 1.22-1.19 1.47-.22.25-.44.28-.81.1-.38-.19-1.59-.59-3.03-1.87-1.12-.99-1.88-2.22-2.1-2.59-.22-.37-.02-.58.16-.77.16-.16.38-.44.56-.66.19-.22.25-.37.38-.62.12-.25.06-.47-.03-.66-.09-.19-.84-2.05-1.16-2.79Z" fill="currentColor"/>
  </svg>;
}

export function WhatsApp() {
  const message = "¡Hola, Jenny! ✨ Vi tu tienda Yanbal y quiero que me ayudes a encontrar mis favoritos. ¿Me cuentas qué está disponible?";
  return <a href={whatsappLink(message)} target="_blank" rel="noreferrer" aria-label="Chatea con Jenny por WhatsApp" title="Chatea con Jenny por WhatsApp" className="whatsapp-float"><WhatsAppMark/><style>{".whatsapp-float{position:fixed;right:18px;bottom:18px;z-index:60;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:#159b65;color:#fff;box-shadow:0 8px 25px #0003;transition:transform .18s,background .18s}.whatsapp-float:hover{transform:scale(1.06);background:#128452}@media(max-width:480px){.whatsapp-float{right:12px;bottom:16px;width:48px;height:48px}.whatsapp-float svg{width:23px;height:23px}}"}</style></a>;
}