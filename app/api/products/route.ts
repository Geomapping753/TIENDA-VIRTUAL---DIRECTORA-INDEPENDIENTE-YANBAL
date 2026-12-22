import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { categoryInfo, products as samples } from "@/lib/products";

const round = (n: number) => Math.round(n * 100) / 100;

export async function GET() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ products: samples, source: "demo" });
  }

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const { data, error } = await db
    .from("products")
    .select("id,sku,name,description,price,sale_price,images,featured,categories(name),inventory(stock_current,stock_reserved)")
    .eq("active", true)
    .order("featured", { ascending: false });

  if (error) return NextResponse.json({ products: samples, source: "demo" });

  const live = (data || []).map((p: any) => {
    const sample = samples.find((item) => item.sku === String(p.sku));
    const campaignPrice = Number(p.sale_price || p.price);
    const regularPrice = Number(p.price);
    const inv = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
    const dbCategory = p.categories?.name;
    const category = categoryInfo.some((item) => item.name === dbCategory)
      ? dbCategory
      : sample?.category ?? categoryInfo[0].name;
    const categorySlug = sample?.categorySlug ?? categoryInfo.find((item) => item.name === category)?.slug ?? categoryInfo[0].slug;

    return {
      id: p.id,
      sku: p.sku || p.id,
      name: p.name,
      description: p.description || sample?.description || "",
      price: round(campaignPrice),
      catalogPrice: campaignPrice,
      regularPrice: regularPrice > campaignPrice ? regularPrice : undefined,
      category,
      categorySlug,
      capacity: sample?.capacity || "",
      image: sample?.image || p.images?.[0] || samples[0].image,
      stock: Math.max(0, (inv?.stock_current || 0) - (inv?.stock_reserved || 0)),
      badge: p.featured ? sample?.badge || "Destacado" : sample?.badge,
    };
  });

  return NextResponse.json({ products: live, source: "supabase" }, { headers: { "Cache-Control": "no-store" } });
}
