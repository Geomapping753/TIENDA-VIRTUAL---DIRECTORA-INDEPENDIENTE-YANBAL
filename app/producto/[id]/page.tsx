"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Minus, Plus, ShoppingBag, X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { useProducts } from "@/components/use-products";
import { useCart } from "@/components/cart";

export default function Product() {
  const { id } = useParams<{ id: string }>();
  const { items, loading } = useProducts();
  const p = items.find(x => x.id === id);
  const c = useCart();
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!zoomOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setZoomOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [zoomOpen]);

  if (!p) return <main className="container section"><h1>{loading ? "Cargando producto…" : "No encontramos el producto"}</h1><Link href="/catalogo">Volver al catálogo</Link></main>;

  return <main className="container section product-detail-page">
    <nav className="breadcrumbs"><Link href="/">Inicio</Link><span>/</span><Link href="/catalogo">Catálogo</Link><span>/</span><span>{p.name}</span></nav>
    <div className="detail">
      <div className="detail-gallery">
        <button className="detail-photo" onClick={() => setZoomOpen(true)} aria-label={"Ampliar fotografía de " + p.name}>
          <Image src={p.image} alt={p.name + " Yanbal"} fill priority sizes="(max-width:700px) 100vw, 52vw" style={{ objectFit: "contain", padding: "6%", boxSizing: "border-box" }} />
          <span className="zoom-hint"><ZoomIn size={16} /> Toca para ampliar y leer detalles</span>
        </button>
        <p className="gallery-caption">Imagen de producto · campaña C13</p>
      </div>
      <section className="detail-copy">
        <span className="eyebrow">{p.category} · CÓD. {p.sku}</span>
        <h1 className="serif">{p.name}</h1>
        <div className="detail-price">Bs {p.price.toFixed(2)} <small>Precio de campaña</small></div>
        {p.regularPrice && p.regularPrice > p.price && <div className="detail-regular">Precio regular <del>Bs {p.regularPrice.toFixed(2)}</del></div>}
        <p className="detail-description">{p.description}</p>
        <div className="detail-stock"><span className="stock-dot" />{p.stock > 0 ? p.stock + " unidades registradas · se verifica al confirmar" : "Disponibilidad por confirmar antes de coordinar la entrega"}</div>
        <div className="purchase-row">
          <div className="detail-quantity" aria-label="Cantidad de productos">
            <button onClick={() => setQuantity(q => Math.max(1, q - 1))} aria-label="Restar una unidad"><Minus size={15} /></button>
            <span aria-live="polite">{quantity}</span>
            <button onClick={() => setQuantity(q => Math.min(99, q + 1))} aria-label="Sumar una unidad"><Plus size={15} /></button>
          </div>
          <button className="button button-orange detail-add" onClick={() => { c.add(p, quantity); setAdded(true); }}><ShoppingBag size={18} /> Agregar a mi bolsa</button>
        </div>
        {added && <div className="detail-added" role="status"><Check size={16} /> {quantity} {quantity === 1 ? "unidad agregada" : "unidades agregadas"} · <Link href="/carrito">Ver mi bolsa ({c.count})</Link></div>}
        <div className="detail-assurance"><b>Tu compra, acompañada</b><span>Precio de revista C13. Revisaremos inventario y entrega al preparar tu pedido; podrás consultar desde tu bolsa.</span></div>
      </section>
    </div>
    {zoomOpen && <div className="zoom-backdrop" role="dialog" aria-modal="true" aria-label={"Imagen ampliada de " + p.name} onClick={() => setZoomOpen(false)}>
      <button className="zoom-close" onClick={() => setZoomOpen(false)} aria-label="Cerrar imagen"><X /></button>
      <div className="zoom-canvas" onClick={e => e.stopPropagation()}>
        <div className="zoom-image-stage" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
          <Image src={p.image} alt={"Detalle ampliado de " + p.name + ", código " + p.sku} fill sizes="95vw" quality={100} style={{ objectFit: "contain", padding: "1%", boxSizing: "border-box" }} />
        </div>
      </div>
      <div className="zoom-tools" onClick={e => e.stopPropagation()}><button onClick={() => setZoom(z => Math.max(1, +(z - .25).toFixed(2)))} aria-label="Reducir zoom" disabled={zoom <= 1}><ZoomOut size={18}/></button><input type="range" min="1" max="3" step="0.25" value={zoom} onChange={e => setZoom(Number(e.target.value))} aria-label="Nivel de zoom"/><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom(z => Math.min(3, +(z + .25).toFixed(2)))} aria-label="Aumentar zoom" disabled={zoom >= 3}><ZoomIn size={18}/></button><button onClick={() => setZoom(1)} aria-label="Restablecer zoom"><RotateCcw size={16}/></button></div>
      <div className="zoom-title">{p.name} · Cód. {p.sku}</div>
    </div>}
    <style>{`.breadcrumbs{display:flex;gap:9px;align-items:center;color:#8a7a70;font-size:11px;margin:0 0 25px}.breadcrumbs a:hover{text-decoration:underline;color:#a84424}.detail{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(350px,.9fr);gap:clamp(32px,7vw,90px);margin:0 auto;max-width:1100px;align-items:start}.detail-gallery{min-width:0}.detail-photo{display:block;position:relative;width:100%;aspect-ratio:1/1.06;background:#fff;border:1px solid #eee8e3;cursor:zoom-in}.detail-photo img{transition:transform .35s}.detail-photo:hover img{transform:scale(1.035)}.zoom-hint{position:absolute;right:16px;bottom:16px;display:flex;align-items:center;gap:7px;background:#fff;color:#35271f;padding:10px 13px;font-size:11px;box-shadow:0 4px 16px #34251a12}.gallery-caption{font-size:10px;color:#8d8178;text-align:center;letter-spacing:.04em}.detail-copy{padding:12px 0}.detail-copy h1{font-size:clamp(38px,4.5vw,58px);line-height:1.04;margin:14px 0 22px}.detail-price{font-size:27px;font-weight:700;color:#b74921}.detail-price small{display:block;margin-top:5px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#88776d;font-weight:400}.detail-regular{margin-top:7px;color:#82736a;font-size:12px}.detail-regular del{margin-left:5px}.detail-description{margin:24px 0;color:#665d57;font-size:14px;line-height:1.8}.detail-stock{display:flex;gap:9px;align-items:center;padding:13px 0;border-top:1px solid #eee5df;border-bottom:1px solid #eee5df;color:#71655d;font-size:11px;line-height:1.5}.detail-stock .stock-dot{width:8px;height:8px;flex-basis:8px}.purchase-row{display:flex;gap:12px;margin-top:22px}.detail-quantity{display:flex;align-items:center;border:1px solid #d9cec7;background:#fff;min-height:48px}.detail-quantity button{width:42px;height:46px;border:0;background:#fff;color:#40342e;display:grid;place-items:center;cursor:pointer}.detail-quantity button:hover{color:#c14b1e}.detail-quantity span{min-width:32px;text-align:center;font-size:14px}.detail-add{flex:1;min-height:48px;font-size:13px}.detail-added{display:flex;align-items:center;gap:6px;color:#477551;font-size:12px;margin-top:12px}.detail-added a{text-decoration:underline;font-weight:700}.detail-assurance{display:grid;gap:6px;background:#fff7f0;padding:16px;margin-top:24px}.detail-assurance b{font-size:12px;color:#5b4337}.detail-assurance span{font-size:11px;line-height:1.6;color:#74665e}.zoom-backdrop{position:fixed;inset:0;z-index:100;background:#17120fec;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:54px 22px 20px}.zoom-canvas{position:relative;width:min(100%,1050px);height:min(76vh,800px);background:#fff;overflow:auto;overscroll-behavior:contain}.zoom-image-stage{position:relative;min-width:100%;min-height:100%;transition:width .15s,height .15s}.zoom-close{position:absolute;top:16px;right:20px;z-index:2;width:42px;height:42px;border:0;background:#fff;color:#30251f;display:grid;place-items:center;cursor:pointer}.zoom-tools{display:flex;align-items:center;gap:11px;background:#fff;color:#30251f;padding:8px 12px;border-radius:25px}.zoom-tools button{width:32px;height:32px;border:0;border-radius:50%;background:#fff4ed;color:#b64c28;display:grid;place-items:center;cursor:pointer}.zoom-tools button:disabled{opacity:.4;cursor:default}.zoom-tools input{width:min(30vw,190px);accent-color:#ef6a24}.zoom-tools span{font-size:11px;min-width:38px;text-align:center}.zoom-title{color:#fff;font-size:12px;letter-spacing:.04em;text-align:center}@media(max-width:700px){.detail{grid-template-columns:1fr;gap:20px}.detail-photo{aspect-ratio:1/1}.detail-copy{padding:4px 0}.detail-copy h1{font-size:40px;margin:10px 0 17px}.purchase-row{gap:8px}.detail-quantity button{width:36px}.detail-add{font-size:11px;padding:12px 10px}.zoom-backdrop{padding:48px 10px 14px;gap:10px}.zoom-canvas{height:72vh}.zoom-tools{gap:6px;padding:6px 9px}.zoom-tools input{width:26vw}.zoom-title{font-size:10px}}`}</style>
  </main>;
}

