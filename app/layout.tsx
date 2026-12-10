import "./globals.css";
import {Header} from "@/components/header";import {Footer} from "@/components/footer";import {WhatsApp} from "@/components/whatsapp";import {Chatbot} from "@/components/chatbot";import {CartProvider} from "@/components/cart";
import type {Metadata} from "next";
export const metadata:Metadata={title:"Jenny Candia | Yanbal en Santa Cruz",description:"Descubre productos Yanbal, ofertas de campaña y asesoría personalizada de Jenny Candia Quiroz en Santa Cruz, Bolivia.",metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000"),openGraph:{title:"Jenny Candia | Belleza que te acompaña",description:"Tienda Yanbal con asesoría, ofertas de la campaña C13.",locale:"es_BO",type:"website"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><CartProvider><Header/>{children}<Footer/><Chatbot/><WhatsApp/></CartProvider></body></html>}
