"use client";
import {MessageCircle} from "lucide-react";
const phone=(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER||"59175504417").replace(/\D/g,"");
export function whatsappLink(msg:string){return "https://wa.me/"+phone+"?text="+encodeURIComponent(msg)}
export function WhatsApp(){return <a href={whatsappLink("¡Hola, Jenny! ✨ Vi tu tienda Yanbal y quiero que me ayudes a encontrar mis favoritos. ¿Me cuentas qué está disponible?")} target="_blank" rel="noreferrer" aria-label="Chatea con Jenny por WhatsApp" style={{position:"fixed",right:20,bottom:20,zIndex:60,width:56,height:56,borderRadius:"50%",display:"grid",placeItems:"center",background:"#159b65",color:"white",boxShadow:"0 8px 25px #0003"}}><MessageCircle size={25}/></a>}
