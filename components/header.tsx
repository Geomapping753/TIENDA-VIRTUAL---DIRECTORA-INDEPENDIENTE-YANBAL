"use client";
import Image from "next/image";
import Link from "next/link";
import { UserRound, ShoppingBag, Menu, X, ClipboardList } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/components/cart";

const consultantOrders = "https://pedidos.yanbal.com/yanbal-bo-b2b/es_BO/";

export function Header() {
  const c = useCart();
  const [open, setOpen] = useState(false);
  return <>
    <a className="consultant-order-bar" href={consultantOrders} target="_blank" rel="noopener noreferrer">
      <ClipboardList size={15} />
      <span>¿Eres consultora Yanbal? <b>Ingresa aquí para realizar tu pedido</b></span>
      <span aria-hidden="true">↗</span>
    </a>
    <div className="promo-strip" style={{ textAlign: "center", padding: "8px 12px", fontSize: 11, letterSpacing: ".08em" }}>
      CAMPAÑA C13 · PRECIOS DE REVISTA · SANTA CRUZ DE LA SIERRA
    </div>
    <header className="site-header">
      <div className="container header-row">
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? "Cerrar menú" : "Abrir menú"}>{open ? <X size={20} /> : <Menu size={20} />}</button>
        <Link href="/" className="brand">
          <Image src="/yanbal-wordmark.png" alt="Yanbal" width={150} height={20} style={{ objectFit: "contain" }} />
          <span>Jenny Candia Quiroz · Directora Independiente</span>
        </Link>
        <nav className="desktop-nav">
          <Link href="/catalogo">Catálogo</Link>
          <Link href="/ofertas" className="nav-offers">Ofertas y combos</Link>
          <Link href="/quiero-ser-consultora">Sé consultora</Link>
          <Link href="/quienes-somos">Quiénes somos</Link>
        </nav>
        <div className="header-actions">
          <Link href="/cuenta" aria-label="Mi cuenta"><UserRound size={20} /><small>Mi cuenta</small></Link>
          <Link href="/carrito" aria-label="Mi bolsa"><ShoppingBag size={20} /><small>Mi bolsa ({c.count})</small></Link>
        </div>
        {open && <nav className="mobile-nav">
          <Link href="/catalogo" onClick={() => setOpen(false)}>Catálogo</Link>
          <Link href="/ofertas" onClick={() => setOpen(false)}>Ofertas y combos</Link>
          <Link href="/quiero-ser-consultora" onClick={() => setOpen(false)}>Sé consultora</Link>
          <Link href="/quienes-somos" onClick={() => setOpen(false)}>Quiénes somos</Link>
          <a href={consultantOrders} target="_blank" rel="noopener noreferrer">Ingresar pedido de consultora ↗</a>
        </nav>}
      </div>
    </header>
    <style>{`.consultant-order-bar{min-height:36px;padding:8px 14px;background:#30241f;color:#fff;display:flex;align-items:center;justify-content:center;gap:9px;font-size:12px;letter-spacing:.02em}.consultant-order-bar b{color:#ffc18e}.consultant-order-bar:hover{background:#491d2e}.site-header{position:sticky;top:0;z-index:30;background:#fff;border-bottom:1px solid #eee7e2}.header-row{min-height:82px;display:flex;align-items:center;justify-content:space-between;gap:24px;position:relative}.brand{display:flex;align-items:center;gap:12px}.brand img{width:130px;height:auto}.brand span{display:block;border-left:1px solid #ddd;padding-left:12px;font-size:10px;color:#736a64;max-width:110px;line-height:1.4}.desktop-nav{display:flex;gap:24px;font-size:13px;align-items:center}.desktop-nav a{transition:color .2s}.desktop-nav a:hover{color:var(--magenta)}.nav-offers{color:var(--magenta);font-weight:bold}.header-actions{display:flex;align-items:center;gap:17px}.header-actions a{display:flex;align-items:center;gap:5px;font-size:12px}.header-actions small{font-size:11px}.menu-toggle{display:none;border:0;background:transparent;color:#30251f}.mobile-nav{display:none}@media(max-width:850px){.brand span{display:none}.desktop-nav{gap:14px;font-size:12px}}@media(max-width:680px){.consultant-order-bar{min-height:38px;font-size:10px;padding:7px 8px}.header-row{min-height:68px;justify-content:space-between}.menu-toggle{display:block;order:0}.brand{position:absolute;left:50%;transform:translateX(-50%)}.desktop-nav{display:none}.brand img{width:106px}.header-actions{gap:12px}.header-actions small{display:none}.mobile-nav{position:absolute;display:grid;top:68px;left:0;right:0;background:white;box-shadow:0 12px 24px #0002;padding:7px 18px 14px}.mobile-nav a{padding:13px 5px;border-top:1px solid #f0e6df;font-size:13px}}`}</style>
  </>;
}

