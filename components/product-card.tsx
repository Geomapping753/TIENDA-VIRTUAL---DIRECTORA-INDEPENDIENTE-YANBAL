"use client";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/products";
import { useCart } from "@/components/cart";

export function ProductCard({ p }: { p: Product }) {
  const c = useCart();
  const [notice, setNotice] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quantity = c.lines.find(line => line.product.id === p.id)?.quantity ?? 0;
  const discount = p.regularPrice ? Math.round((1 - p.price / p.regularPrice) * 100) : 0;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function addProduct() {
    c.add(p);
    setNotice(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(false), 3600);
  }

  return <>
    {notice && <div className="add-toast" role="status" aria-live="polite"><CheckCircle2 size={21}/><span><b>Producto añadido a la bolsa</b><small>{p.name} · Cantidad: {Math.min(99, quantity + 1)}</small></span><button type="button" onClick={() => setNotice(false)} aria-label="Cerrar aviso"><X size={20}/></button></div>}
    <article className="product-card">

    <div className="product-media"><Link href={"/producto/" + p.id} className="product-image" aria-label={"Ver detalle de " + p.name}>
      <Image src={p.image} alt={p.name} fill sizes="(max-width:700px) 70vw, (max-width:1100px) 35vw, 260px" quality={95} style={{ objectFit: "contain", padding: "2%", boxSizing: "border-box" }} />
      {p.badge && <span className="product-badge">{p.badge}</span>}
    </Link><div className={"quick-add " + (quantity ? "has-quantity" : "")}>
      {quantity > 0 && <button type="button" className="remove-quick" onClick={() => c.remove(p.id)} aria-label={"Quitar " + p.name + " de la bolsa"} title="Quitar de la bolsa"><Trash2 size={15}/></button>}
      {quantity > 0 && <span className="quick-count" aria-live="polite">{quantity}</span>}
      <button type="button" className="quick-plus" onClick={addProduct} aria-label={"Agregar " + p.name + " a la bolsa"} title="Agregar una unidad"><Plus size={19}/></button>
    </div></div>
    <div className="product-info">
      <div className="price-row"><b>Bs {p.price.toFixed(2)}</b>{discount > 0 && <span>-{discount}%</span>}</div>
      {p.regularPrice && <del className="regular-price">Bs {p.regularPrice.toFixed(2)}</del>}
      <Link href={"/producto/" + p.id} className="product-name">{p.name}</Link>
      <div className="price-caption">Precio de revista · Campaña C13 Bolivia 2026</div>
      <div className={"stock-note " + (p.stock > 0 ? "in-stock" : "check-stock")}><span className="stock-dot" /> {p.stock > 0 ? "Disponible · " + p.stock + " en stock" : "Stock a confirmar para esta campaña"}</div>
      <div className="sku-row"><span>Cód. {p.sku}</span><Link href={"/producto/" + p.id}>Ver producto ↗</Link></div>
      <button type="button" className="add-button" onClick={addProduct}><ShoppingBag size={16}/> Agregar a mi bolsa</button>
    </div>
    <style>{".product-card{position:relative;background:#fff;min-width:0;border:1px solid #e9e8e5;border-radius:13px;overflow:hidden;transition:box-shadow .25s,transform .25s}.product-card:hover{box-shadow:0 13px 32px #34251a18;transform:translateY(-2px)}.product-media{position:relative;background:#fff}.product-image{display:block;position:relative;aspect-ratio:1.34/1;overflow:hidden;background:#fff}.product-image img{transition:transform .3s}.product-card:hover .product-image img{transform:scale(1.04)}.product-badge{position:absolute;left:10px;bottom:10px;background:#fff;border:1px solid #f36d21;border-radius:5px;color:#d84f24;padding:5px 8px;font-size:9px}.quick-add{position:absolute;right:10px;top:10px;min-width:40px;height:38px;border-radius:22px;padding:0 3px;background:#e95826;color:#fff;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 3px 12px #51261630}.quick-add.has-quantity{padding:0 5px}.quick-add button{border:0;color:#fff;background:transparent;display:grid;place-items:center;width:25px;height:30px;cursor:pointer;border-radius:50%;transition:background .2s,transform .2s}.quick-add button:hover{background:#c4124b;transform:scale(1.06)}.quick-add .quick-plus{width:26px}.quick-count{min-width:10px;text-align:center;font-size:13px;font-weight:700}.product-info{padding:12px 13px 14px}.price-row{display:flex;justify-content:space-between;align-items:center;gap:6px}.price-row>b{font-size:20px;color:#24242b}.price-row>span{font-size:10px;font-weight:700;color:#e45527;border:1px solid #e45527;border-radius:18px;padding:4px 8px}.regular-price{display:block;color:#6c6b70;font-size:11px;margin-top:2px}.product-name{font-size:13px;line-height:1.4;min-height:38px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:8px 0;color:#4b4a50}.price-caption{font-size:9px;color:#9a5a3c;line-height:1.4;min-height:25px}.stock-note{display:flex;align-items:center;gap:6px;margin:5px 0 7px;color:#746860;font-size:9px;line-height:1.35}.stock-dot{width:7px;height:7px;background:#d29b4a;border-radius:50%;flex:0 0 7px}.stock-note.in-stock .stock-dot{background:#36a36b}.sku-row{display:flex;justify-content:space-between;gap:4px;font-size:9px;color:#78767c;margin:9px 0 10px}.sku-row a{color:#b94e2b}.add-button{width:100%;min-height:42px;padding:10px;border:0;border-radius:5px;background:var(--yanbal);color:#fff;font-size:11px;font-weight:700;display:flex;gap:8px;align-items:center;justify-content:center;cursor:pointer;transition:filter .2s,transform .2s}.add-button:hover{filter:brightness(.94);transform:translateY(-1px)}.add-toast{position:fixed;z-index:1000;top:16px;right:18px;width:min(440px,calc(100vw - 28px));min-height:60px;padding:13px 16px;display:flex;align-items:center;gap:12px;background:#20212a;color:#fff;border-radius:7px;box-shadow:0 12px 35px #0003;animation:toast-in .22s ease-out}.add-toast>svg{flex:none;color:#54c4c5}.add-toast>span{display:grid;gap:3px;flex:1;min-width:0}.add-toast b{font-size:14px}.add-toast small{font-size:11px;color:#e1dfdf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.add-toast>button{border:0;background:transparent;color:#fff;display:grid;place-items:center;padding:4px;cursor:pointer}.add-toast>button:hover{color:#f9ad82}@keyframes toast-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}@media(max-width:700px){.product-image{aspect-ratio:1.18/1}.product-info{padding:10px}.price-row>b{font-size:17px}.product-name{font-size:12px;min-height:35px}.sku-row{font-size:8px}.price-caption{font-size:8px;min-height:23px}.quick-add{min-width:36px;height:36px;right:7px;top:7px}.quick-add button{width:23px;height:28px}.quick-add .quick-plus{width:24px}.add-toast{top:10px;right:10px;width:calc(100vw - 20px)}.add-toast b{font-size:12px}}"}</style>
  </article>
  </>;
}