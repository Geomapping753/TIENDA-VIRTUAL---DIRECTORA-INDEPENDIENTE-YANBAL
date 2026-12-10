"use client";
import {useEffect,useState} from "react";
import {createClient} from "@supabase/supabase-js";
import {products as sample,Product} from "@/lib/products";
export function useProducts(){const [items,setItems]=useState<Product[]>(sample),[loading,setLoading]=useState(true);useEffect(()=>{let active=true;const refresh=()=>fetch("/api/products",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{if(active&&data?.products)setItems(data.products)}).catch(()=>{}).finally(()=>{if(active)setLoading(false)});void refresh();const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return()=>{active=false};const db=createClient(url,key);const channel=db.channel("public-inventory").on("postgres_changes",{event:"*",schema:"public",table:"inventory"},()=>void refresh()).subscribe();return()=>{active=false;void db.removeChannel(channel)}},[]);return {items,loading}}
