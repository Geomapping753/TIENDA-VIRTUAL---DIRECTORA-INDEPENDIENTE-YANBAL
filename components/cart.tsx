"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Product } from "@/lib/products";

type Line = { product: Product; quantity: number };
type Cart = { lines: Line[]; add: (p: Product, quantity?: number) => void; setQuantity: (id: string, n: number) => void; remove: (id: string) => void; clear: () => void; count: number; total: number };
const C = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  useEffect(() => { try { const s = localStorage.getItem("jenny-cart"); if (s) setLines(JSON.parse(s)); } catch {} }, []);
  useEffect(() => { localStorage.setItem("jenny-cart", JSON.stringify(lines)); }, [lines]);
  const value = useMemo<Cart>(() => ({
    lines,
    add: (p, quantity = 1) => setLines(a => {
      const current = a.find(y => y.product.id === p.id);
      return current
        ? a.map(y => y.product.id === p.id ? { ...y, quantity: Math.min(99, y.quantity + quantity) } : y)
        : [{ product: p, quantity: Math.max(1, Math.min(99, quantity)) }, ...a];
    }),
    setQuantity: (id, n) => setLines(a => a.map(x => x.product.id === id ? { ...x, quantity: Math.max(1, Math.min(99, n)) } : x)),
    remove: id => setLines(a => a.filter(x => x.product.id !== id)),
    clear: () => setLines([]),
    count: lines.reduce((n, x) => n + x.quantity, 0),
    total: lines.reduce((n, x) => n + x.quantity * x.product.price, 0),
  }), [lines]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useCart() { const c = useContext(C); if (!c) throw Error("CartProvider requerido"); return c; }
