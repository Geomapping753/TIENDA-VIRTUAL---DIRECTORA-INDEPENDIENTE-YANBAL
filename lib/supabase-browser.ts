"use client";
import {createClient, type SupabaseClient} from "@supabase/supabase-js";
let instance:SupabaseClient|null=null;
export function getSupabase(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return null;if(!instance)instance=createClient(url,key);return instance}
