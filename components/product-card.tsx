"use client";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, Check, Plus } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/products";
import { useCart } from "@/components/cart";

export function ProductCard({ p }: { p: Product }) {
  const c = useCart();
  const [notice, setNotice] = useState(false);
  const discount = p.regularPrice ? Math.round((1 - p.price / p.regularPrice) * 100) : 0;
  return <article className="product-card">
    <div className="product-media"><Link href={"/producto/" + p.id} className="product-image" aria-label={"Ver detalle de " + p.name}>
      <Image src={p.image} alt={p.name} fill sizes="(max-width:700px) 70vw, (max-width:1100px) 35vw, 260px" quality={95} style={{ objectFit: "contain", padding: "2%", boxSizing: "border-box" }} />
      {p.badge && <span className="product-badge">{p.badge}</span>}
    </Link><button className="quick-add" onClick={() => { c.add(p); setNotice(true); }} aria-label={`Agregar ${p.name} a la bolsa`} title="Agregar a la bolsa"><Plus size={24}/></button></div>
    <div className="product-info">
      <div className="price-row"><b>Bs {p.price.toFixed(2)}</b>{discount > 0 && <span>-{discount}%</span>}</div>
      {p.regularPrice && <del className="regular-price">Bs {p.regularPrice.toFixed(2)}</del>}
      <Link href={"/producto/" + p.id} className="product-name">{p.name}</Link>
      <div className="price-caption">Precio de revista · Campaña C13 Bolivia 2026</div>
      <div className={`stock-note ${p.stock > 0 ? "in-stock" : "check-stock"}`}><span className="stock-dot" /> {p.stock > 0 ? `Disponible · ${p.stock} en stock` : "Stock a confirmar para esta campaña"}</div>
      <div className="sku-row"><span>Cód. {p.sku}</span><Link href={"/producto/" + p.id}>Ver producto ↗</Link></div>
      <button className="add-button" onClick={() => { c.add(p); setNotice(true); }}><ShoppingBag size={16} /> Agregar a mi bolsa</button>
      {notice && <span role="status" className="added-note"><Check size={14} /> Agregado <Link href="/carrito">Ver bolsa ({c.count})</Link></span>}
    </div>
    <style>{`.product-card{background:#fff;min-width:0;border:1px solid #e9e8e5;border-radius:13px;overflow:hidden;transition:box-shadow .25s,transform .25s}.product-card:hover{box-shadow:0 13px 32px #34251a18;transform:translateY(-2px)}.product-media{position:relative;background:#fff}.product-image{display:block;position:relative;aspect-ratio:1.34/1;overflow:hidden;background:#fff}.product-image img{transition:transform .3s}.product-card:hover .product-image img{transform:scale(1.04)}.product-badge{position:absolute;left:10px;bottom:10px;background:#fff;border:1px solid #f36d21;border-radius:5px;color:#d84f24;padding:5px 8px;font-size:9px}.quick-add{position:absolute;right:10px;top:10px;width:39px;height:39px;border:0;border-radius:50%;display:grid;place-items:center;background:#e95826;color:#fff;cursor:pointer;box-shadow:0 3px 12px #51261630;transition:transform .2s,background .2s}.quick-add:hover{background:#c4124b;transform:scale(1.06)}.product-info{padding:12px 13px 14px}.price-row{display:flex;justify-content:space-between;align-items:center;gap:6px}.price-row>b{font-size:20px;color:#24242b}.price-row>span{font-size:10px;font-weight:700;color:#e45527;border:1px solid #e45527;border-radius:18px;padding:4px 8px}.regular-price{display:block;color:#6c6b70;font-size:11px;margin-top:2px}.product-name{font-size:13px;line-height:1.4;min-height:38px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:8px 0;color:#4b4a50}.price-caption{font-size:9px;color:#9a5a3c;line-height:1.4;min-height:25px}.stock-note{display:flex;align-items:center;gap:6px;margin:5px 0 7px;color:#746860;font-size:9px;line-height:1.35}.stock-dot{width:7px;height:7px;background:#d29b4a;border-radius:50%;flex:0 0 7px}.stock-note.in-stock .stock-dot{background:#36a36b}.sku-row{display:flex;justify-content:space-between;gap:4px;font-size:9px;color:#78767c;margin:9px 0 10px}.sku-row a{color:#b94e2b}.add-button{width:100%;min-height:42px;padding:10px;border:0;border-radius:5px;background:var(--yanbal);color:#fff;font-size:11px;font-weight:700;display:flex;gap:8px;align-items:center;justify-content:center;cursor:pointer;transition:filter .2s,transform .2s}.add-button:hover{filter:brightness(.94);transform:translateY(-1px)}.added-note{display:flex;justify-content:center;align-items:center;gap:5px;margin-top:8px;color:#477551;font-size:10px}.added-note a{text-decoration:underline;font-weight:bold}@media(max-width:700px){.product-image{aspect-ratio:1.18/1}.product-info{padding:10px}.price-row>b{font-size:17px}.product-name{font-size:12px;min-height:35px}.sku-row{font-size:8px}.price-caption{font-size:8px;min-height:23px}.quick-add{width:35px;height:35px}}`}</style>
  </article>;
}

