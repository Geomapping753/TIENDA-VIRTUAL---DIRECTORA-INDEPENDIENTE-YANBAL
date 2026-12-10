"use client";
import {ProductCard} from "@/components/product-card";import {useProducts} from "@/components/use-products";
export default function FeaturedProducts(){const {items}=useProducts();return <div className="grid">{items.slice(0,4).map(p=><ProductCard key={p.id} p={p}/>)}</div>}
