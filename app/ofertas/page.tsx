"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Gift, Percent, Sparkles, Truck } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { useProducts } from "@/components/use-products";
import { campaign } from "@/lib/products";

type OfferTab = "Combos" | "Productos";

export default function Offers() {
  const { items, loading } = useProducts();
  const bundles = items.filter((p) => p.category === "Combos");
  const offers = items.filter((p) => p.catalogPrice > 0 && p.category !== "Combos");
  const [tab, setTab] = useState<OfferTab>("Combos");
  const contentRef = useRef<HTMLDivElement>(null);
  const show = tab === "Combos" ? bundles : offers;

  const scrollToContent = () => contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <main className="cat-page">
      <section className="cat-hero">
        <div className="cat-hero-bg" aria-hidden="true" />
        <div className="container cat-hero-inner">
          <div className="cat-hero-copy">
            <span className="cat-kicker"><Sparkles size={14} /> Ofertas y combos · Campaña {campaign.shortName}</span>
            <h1>Un detalle especial, <em>un precio más lindo.</em></h1>
            <p>
              Combos, sets de regalo y productos favoritos de la revista de campaña {campaign.shortName}, con precios de revista
              y la asesoría personal de Jenny Candia.
            </p>
            <div className="cat-hero-actions">
              <button type="button" className="cat-btn cat-btn-primary" onClick={scrollToContent}>
                Ver ofertas <ArrowRight size={16} />
              </button>
              <Link href="/catalogo" className="cat-btn cat-btn-ghost">
                Explorar catálogo completo
              </Link>
            </div>
            <div className="cat-hero-stats">
              <span><b>{bundles.length}</b> combos y sets</span>
              <i />
              <span><b>{offers.length}</b> productos en oferta</span>
              <i />
              <span><b>Hasta 55%</b> de ahorro</span>
            </div>
          </div>

          <div className="cat-hero-card" aria-hidden="true">
            <div className="cat-hero-seal">
              <span>CAMPAÑA</span>
              <b>{campaign.shortName}</b>
              <small>OFERTAS · 2026</small>
            </div>
            <div className="cat-hero-thumbs">
              <div className="cat-thumb t1"><Image src="/products/clean/set-cielo.jpg" alt="" fill sizes="140px" style={{ objectFit: "contain", padding: "10%" }} /></div>
              <div className="cat-thumb t2"><Image src="/products/clean/duo-mix-chic.jpg" alt="" fill sizes="160px" style={{ objectFit: "contain", padding: "9%" }} /></div>
              <div className="cat-thumb t3"><Image src="/products/clean/set-solo-parfum.jpg" alt="" fill sizes="140px" style={{ objectFit: "contain", padding: "10%" }} /></div>
            </div>
            <div className="cat-hero-period">
              <span>Vigencia de precios</span>
              <b>{campaign.period}</b>
            </div>
          </div>
        </div>
      </section>

      <section className="container offers-content" ref={contentRef}>
        <div className="offers-head">
          <div>
            <h2 className="cat-result-title">
              {tab === "Combos" ? "Combos y sets" : "Productos en oferta"}
            </h2>
            <p>{show.length} {show.length === 1 ? "opción" : "opciones"} · Campaña {campaign.name}</p>
          </div>
          <div className="cat-result-side">
            <span className="cat-result-pill"><BadgeCheck size={15} /> Precios de revista</span>
          </div>
        </div>

        <div className="offer-tabs" role="tablist" aria-label="Ofertas de la campaña">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "Combos"}
            className={tab === "Combos" ? "active" : ""}
            onClick={() => setTab("Combos")}
          >
            <Gift size={16} /> Combos y sets <em>{bundles.length}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "Productos"}
            className={tab === "Productos" ? "active" : ""}
            onClick={() => setTab("Productos")}
          >
            <Percent size={16} /> Productos en oferta <em>{offers.length}</em>
          </button>
        </div>

        {!loading && show.length === 0 ? (
          <div className="cat-empty">
            <span className="cat-empty-icon"><Gift size={30} /></span>
            <h3>Las ofertas se están actualizando</h3>
            <p>Escríbele a Jenny para consultar el catálogo vigente o explora todos los productos de la campaña {campaign.shortName}.</p>
            <Link href="/catalogo" className="cat-btn cat-btn-primary">Ver tienda</Link>
          </div>
        ) : (
          <div className="cat-grid">
            {show.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}

        <div className="cat-help">
          <div className="cat-help-copy">
            <span className="cat-help-icon"><Truck size={20} /></span>
            <div>
              <b>¿Quieres armar un combo o confirmar disponibilidad?</b>
              <p>Escríbele a Jenny y con gusto te ayuda a elegir la mejor opción con entrega en Santa Cruz.</p>
            </div>
          </div>
          <div className="cat-help-actions">
            <Link href="/catalogo" className="cat-btn cat-btn-light">Ver catálogo completo</Link>
            <a href="https://wa.me/59175504417?text=Hola%20Jenny%2C%20quiero%20consultar%20por%20las%20ofertas%20y%20combos%20de%20la%20campa%C3%B1a%20C13." target="_blank" rel="noreferrer" className="cat-btn cat-btn-primary">
              Consultar por WhatsApp
            </a>
          </div>
        </div>

        <p className="cat-legal">
          Precios de revista de la campaña {campaign.name}, vigentes del {campaign.period} o hasta agotar stock. Consulta disponibilidad antes de confirmar tu pedido.
        </p>
      </section>
    </main>
  );
}
