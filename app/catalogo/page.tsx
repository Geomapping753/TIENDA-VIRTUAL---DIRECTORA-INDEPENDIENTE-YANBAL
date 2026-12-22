"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpDown,
  BadgeCheck,
  FileSpreadsheet,
  PackageSearch,
  Search,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { campaign, categoryInfo } from "@/lib/products";
import { ProductCard } from "@/components/product-card";
import { useProducts } from "@/components/use-products";

type SortKey = "featured" | "price-asc" | "price-desc" | "discount" | "name";

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Destacados primero" },
  { value: "price-asc", label: "Precio: menor a mayor" },
  { value: "price-desc", label: "Precio: mayor a menor" },
  { value: "discount", label: "Mayor descuento" },
  { value: "name", label: "Nombre A – Z" },
];

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const discountOf = (regular?: number, price?: number) =>
  regular && price && regular > price ? 1 - price / regular : 0;

export default function Catalog() {
  const { items, loading } = useProducts();
  const [cat, setCat] = useState("Todos");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("featured");
  const searchRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("categoria") || params.get("cat");
    if (!raw) return;
    const match = categoryInfo.find(
      (info) => info.slug === raw.toLowerCase() || normalize(info.name) === normalize(raw),
    );
    if (match) setCat(match.name);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        setQ("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    const needle = normalize(q.trim());
    if (!needle) return items;
    return items.filter(
      (p) =>
        normalize(p.name).includes(needle) ||
        normalize(p.category).includes(needle) ||
        normalize(p.description).includes(needle) ||
        p.sku.toLowerCase().includes(needle),
    );
  }, [items, q]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    switch (sort) {
      case "price-asc":
        arr.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        arr.sort((a, b) => b.price - a.price);
        break;
      case "discount":
        arr.sort((a, b) => discountOf(b.regularPrice, b.price) - discountOf(a.regularPrice, a.price));
        break;
      case "name":
        arr.sort((a, b) => a.name.localeCompare(b.name, "es"));
        break;
      default:
        arr.sort((a, b) => Number(Boolean(b.badge)) - Number(Boolean(a.badge)));
    }
    return arr;
  }, [filtered, sort]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of filtered) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [filtered]);

  const groups = useMemo(
    () =>
      categoryInfo
        .map((info) => ({ info, products: sorted.filter((p) => p.category === info.name) }))
        .filter((group) => (cat === "Todos" || group.info.name === cat) && group.products.length > 0),
    [sorted, cat],
  );

  const hasFilters = q.trim().length > 0 || cat !== "Todos" || sort !== "featured";
  const totalShown = groups.reduce((n, group) => n + group.products.length, 0);

  const scrollToContent = () => {
    contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const clearCategoryParam = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("categoria");
    url.searchParams.delete("cat");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };

  const selectCategory = (name: string) => {
    setCat(name);
    const info = categoryInfo.find((item) => item.name === name);
    const url = new URL(window.location.href);
    if (info) url.searchParams.set("categoria", info.slug);
    else url.searchParams.delete("categoria");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    window.setTimeout(scrollToContent, 40);
  };

  const resetFilters = () => {
    setQ("");
    setCat("Todos");
    setSort("featured");
    clearCategoryParam();
  };

  return (
    <main className="cat-page">
      {/* HERO */}
      <section className="cat-hero">
        <div className="cat-hero-bg" aria-hidden="true" />
        <div className="container cat-hero-inner">
          <div className="cat-hero-copy">
            <span className="cat-kicker"><Sparkles size={14} /> Selección de productos · Campaña {campaign.shortName}</span>
            <h1>Catálogo <em>Yanbal</em></h1>
            <p>
              Explora 44 productos registrados de la campaña {campaign.shortName}, con fotografías nítidas sobre fondo blanco,
              precios de campaña y la asesoría personal de Jenny Candia.
            </p>
            <div className="cat-hero-actions">
              <button type="button" className="cat-btn cat-btn-primary" onClick={scrollToContent}>
                Ver productos <ArrowRight size={16} />
              </button>
              <a className="cat-btn cat-btn-ghost" href={campaign.catalogFile} download>
                <FileSpreadsheet size={17} /> Descargar selección en Excel
              </a>
            </div>
            <div className="cat-hero-stats">
              <span><b>{items.length}</b> productos</span>
              <i />
              <span><b>{categoryInfo.length}</b> categorías</span>
              <i />
              <span><b>Precios</b> de revista</span>
            </div>
          </div>

          <div className="cat-hero-card" aria-hidden="true">
            <div className="cat-hero-seal">
              <span>CAMPAÑA</span>
              <b>{campaign.shortName}</b>
              <small>BOLIVIA · 2026</small>
            </div>
            <div className="cat-hero-thumbs">
              <div className="cat-thumb t1"><Image src="/products/clean/ccori-parfum.jpg" alt="" fill sizes="140px" style={{ objectFit: "contain", padding: "10%" }} /></div>
              <div className="cat-thumb t2"><Image src="/products/clean/collar-astra.jpg" alt="" fill sizes="160px" style={{ objectFit: "contain", padding: "9%" }} /></div>
              <div className="cat-thumb t3"><Image src="/products/clean/paleta-sombras.jpg" alt="" fill sizes="140px" style={{ objectFit: "contain", padding: "10%" }} /></div>
            </div>
            <div className="cat-hero-period">
              <span>Vigencia de precios</span>
              <b>{campaign.period}</b>
            </div>
          </div>
        </div>
      </section>

      {/* TOOLBAR */}
      <div className="cat-toolbar-wrap">
        <div className="container cat-toolbar">
          <div className="cat-toolbar-row">
            <label className="cat-search">
              <Search size={19} />
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => {
                  const value = e.target.value;
                  setQ(value);
                  if (value.trim() && cat !== "Todos") {
                    setCat("Todos");
                    clearCategoryParam();
                  }
                }}
                placeholder="Busca por producto, categoría o código…"
                aria-label="Buscar productos"
              />
              {q ? (
                <button type="button" onClick={() => { setQ(""); searchRef.current?.focus(); }} aria-label="Limpiar búsqueda"><X size={17} /></button>
              ) : (
                <kbd>/</kbd>
              )}
            </label>

            <label className="cat-sort">
              <ArrowUpDown size={16} />
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Ordenar productos">
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <a className="cat-excel" href={campaign.catalogFile} download>
              <FileSpreadsheet size={17} />
              <span>Selección {campaign.shortName} en Excel</span>
            </a>
          </div>

          <div className="cat-chips" role="tablist" aria-label="Categorías">
            <button
              type="button"
              role="tab"
              aria-selected={cat === "Todos"}
              className={"cat-chip" + (cat === "Todos" ? " active" : "")}
              onClick={() => selectCategory("Todos")}
            >
              <span className="cat-chip-dot" style={{ background: "linear-gradient(135deg,#f36d21,#c4124b)" }} />
              Todos
              <em>{filtered.length}</em>
            </button>
            {categoryInfo.map((info) => (
              <button
                key={info.slug}
                type="button"
                role="tab"
                aria-selected={cat === info.name}
                className={"cat-chip" + (cat === info.name ? " active" : "")}
                onClick={() => selectCategory(info.name)}
              >
                <span className="cat-chip-dot" style={{ background: info.accent }} />
                {info.name}
                <em>{counts[info.name] ?? 0}</em>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CONTENT */}
      <div className="container cat-content" ref={contentRef}>
        <div className="cat-resultbar">
          <div>
            {q.trim() ? (
              <h2 className="cat-result-title">Resultados para <em>“{q.trim()}”</em></h2>
            ) : cat === "Todos" ? (
              <h2 className="cat-result-title">Todo el catálogo</h2>
            ) : (
              <h2 className="cat-result-title">{cat}</h2>
            )}
            <p>{totalShown} {totalShown === 1 ? "producto" : "productos"} · Campaña {campaign.name}</p>
          </div>
          <div className="cat-result-side">
            <span className="cat-result-pill"><BadgeCheck size={15} /> Precios de revista</span>
            {hasFilters && (
              <button type="button" className="cat-clear" onClick={resetFilters}><X size={14} /> Limpiar filtros</button>
            )}
          </div>
        </div>

        {groups.length > 0 && (
          <div className="cat-groups">
            {groups.map(({ info, products }) => {
              const style = { "--cat-accent": info.accent, "--cat-soft": info.soft } as CSSProperties;
              return (
                <section className="cat-section" key={info.slug} style={style} aria-labelledby={`cat-${info.slug}`}>
                  <header className="cat-section-head">
                    <div className="cat-section-title">
                      <span className="cat-section-mark" />
                      <div>
                        <h3 id={`cat-${info.slug}`}>{info.name}</h3>
                        <p>{info.tagline}</p>
                      </div>
                    </div>
                    <span className="cat-section-count">{products.length} {products.length === 1 ? "producto" : "productos"}</span>
                  </header>
                  <div className="cat-grid">
                    {products.map((p) => <ProductCard key={p.id} p={p} />)}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {loading && groups.length === 0 && (
          <div className="cat-skeletons" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, index) => <div className="cat-skeleton" key={index} />)}
          </div>
        )}

        {!loading && groups.length === 0 && (
          <div className="cat-empty">
            <span className="cat-empty-icon"><PackageSearch size={30} /></span>
            <h3>No encontramos productos con esa búsqueda</h3>
            <p>Prueba con otro nombre, categoría o código. También puedes ver todo el catálogo de la campaña {campaign.shortName}.</p>
            <button type="button" className="cat-btn cat-btn-primary" onClick={resetFilters}>Ver todo el catálogo</button>
          </div>
        )}

        <div className="cat-help">
          <div className="cat-help-copy">
            <span className="cat-help-icon"><Truck size={20} /></span>
            <div>
              <b>¿No encuentras lo que buscas o quieres confirmar disponibilidad?</b>
              <p>Escríbele a Jenny y con gusto te ayuda a armar tu pedido con entrega en Santa Cruz.</p>
            </div>
          </div>
          <div className="cat-help-actions">
            <Link href="/ofertas" className="cat-btn cat-btn-light">Ver ofertas y combos</Link>
            <a href="https://wa.me/59175504417?text=Hola%20Jenny%2C%20quiero%20consultar%20por%20un%20producto%20del%20cat%C3%A1logo%20C13." target="_blank" rel="noreferrer" className="cat-btn cat-btn-primary">
              Consultar por WhatsApp
            </a>
          </div>
        </div>

        <p className="cat-legal">
          Precios de revista de la campaña {campaign.name}, vigentes del {campaign.period} o hasta agotar stock. Consulta disponibilidad antes de confirmar tu pedido.
        </p>
      </div>
    </main>
  );
}
