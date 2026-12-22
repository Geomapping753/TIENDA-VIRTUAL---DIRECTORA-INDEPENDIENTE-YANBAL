"use client";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getCategory, type Product } from "@/lib/products";
import { useCart } from "@/components/cart";

export function ProductCard({ p }: { p: Product }) {
  const c = useCart();
  const [notice, setNotice] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quantity = c.lines.find(line => line.product.id === p.id)?.quantity ?? 0;
  const discount = p.regularPrice && p.regularPrice > p.price ? Math.round((1 - p.price / p.regularPrice) * 100) : 0;
  const info = getCategory(p.category);
  const accentStyle = {
    "--cat-accent": info?.accent ?? "#d9531e",
    "--cat-soft": info?.soft ?? "#fdefe8",
  } as CSSProperties;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function addProduct() {
    c.add(p);
    setNotice(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(false), 3200);
  }

  return <>
    {notice && <div className="add-toast" role="status" aria-live="polite">
      <span className="add-toast-icon"><CheckCircle2 size={18} /></span>
      <span><b>Producto añadido a la bolsa</b><small>{p.name} · Cantidad: {Math.max(1, quantity)}</small></span>
      <Link href="/carrito" className="add-toast-link">Ver bolsa</Link>
      <button type="button" onClick={() => setNotice(false)} aria-label="Cerrar aviso"><X size={16} /></button>
    </div>}

    <article className="product-card" style={accentStyle}>
      <div className="product-media">
        <Link href={"/producto/" + p.id} className="product-image" aria-label={"Ver detalle de " + p.name}>
          <Image
            src={p.image}
            alt={p.name + " · Yanbal"}
            fill
            sizes="(max-width:640px) 48vw, (max-width:1024px) 32vw, 260px"
            quality={90}
            style={{ objectFit: "contain", padding: "7%", boxSizing: "border-box" }}
          />
        </Link>
        {p.badge && <span className="product-badge">{p.badge}</span>}
        {discount > 0 && <span className="discount-chip">-{discount}%</span>}
        <div className={"quick-add " + (quantity ? "has-quantity" : "")}>
          {quantity > 0 && <button type="button" className="remove-quick" onClick={() => c.remove(p.id)} aria-label={"Quitar " + p.name + " de la bolsa"} title="Quitar de la bolsa"><Trash2 size={14} /></button>}
          {quantity > 0 && <span className="quick-count" aria-live="polite">{quantity}</span>}
          <button type="button" className="quick-plus" onClick={addProduct} aria-label={"Agregar " + p.name + " a la bolsa"} title="Agregar una unidad"><Plus size={18} /></button>
        </div>
      </div>

      <div className="product-info">
        <div className="product-meta">
          <span className="product-cat">{p.category}</span>
          <span className="product-sku">Cód. {p.sku}</span>
        </div>
        <Link href={"/producto/" + p.id} className="product-name">{p.name}</Link>
        <div className="product-capacity">{p.capacity}</div>
        <div className="price-row">
          <b><small>Bs</small> {p.price.toFixed(2)}</b>
          {discount > 0 && p.regularPrice && <del className="regular-price">Bs {p.regularPrice.toFixed(2)}</del>}
        </div>
        <div className={"stock-note " + (p.stock > 0 ? "in-stock" : "check-stock")}>
          <span className="stock-dot" /> {p.stock > 0 ? "Disponible · " + p.stock + " en stock" : "Disponible a pedido"}
        </div>
        <button type="button" className="add-button" onClick={addProduct}>
          <ShoppingBag size={15} /> Agregar a mi bolsa
        </button>
      </div>
    </article>
  </>;
}
