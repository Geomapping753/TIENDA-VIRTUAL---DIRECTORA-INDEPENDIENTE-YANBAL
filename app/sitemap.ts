import type {MetadataRoute} from "next";
export default function sitemap():MetadataRoute.Sitemap{const base=process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000";return ["","/catalogo","/quiero-ser-consultora"].map(x=>({url:base+x,lastModified:new Date()}))}
