export type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  categorySlug: string;
  capacity: string;
  price: number;
  catalogPrice: number;
  regularPrice?: number;
  stock: number;
  description: string;
  image: string;
  badge?: string;
};

export type CategoryInfo = {
  name: string;
  slug: string;
  tagline: string;
  accent: string;
  soft: string;
};

type Seed = [
  sku: string,
  name: string,
  category: string,
  capacity: string,
  campaign: number,
  regular: number,
  description: string,
  slug: string,
  badge?: string,
];

export const categoryInfo: CategoryInfo[] = [
  {
    name: "Perfumes",
    slug: "perfumes",
    tagline: "Fragancias que dejan huella, de día o de noche.",
    accent: "#b45309",
    soft: "#fdf3e3",
  },
  {
    name: "Maquillaje",
    slug: "maquillaje",
    tagline: "Color, definición y acabados de tendencia para tu rostro.",
    accent: "#be2a6b",
    soft: "#fdeef4",
  },
  {
    name: "Tratamiento facial",
    slug: "tratamiento-facial",
    tagline: "Rutinas que cuidan, hidratan y renuevan tu piel.",
    accent: "#0f7c82",
    soft: "#e8f6f5",
  },
  {
    name: "Joyería",
    slug: "joyeria",
    tagline: "Detalles bañados en oro para brillar todos los días.",
    accent: "#a16207",
    soft: "#fbf5e4",
  },
  {
    name: "Protección solar",
    slug: "proteccion-solar",
    tagline: "Escudos ligeros para disfrutar del sol con tranquilidad.",
    accent: "#1d7fc4",
    soft: "#eaf4fb",
  },
  {
    name: "Cuidado personal",
    slug: "cuidado-personal",
    tagline: "Rituales de belleza para cuerpo, manos y baño.",
    accent: "#6d4bc4",
    soft: "#f1edfb",
  },
  {
    name: "Combos",
    slug: "combos",
    tagline: "Sets y dúos listos para regalar o consentirte más.",
    accent: "#d9531e",
    soft: "#fdefe8",
  },
];

const categoryBySlug = new Map(categoryInfo.map((c) => [c.slug, c]));

const rows: Seed[] = [
  ["231", "Ccori Parfum 50 ml", "Perfumes", "50 ml", 405, 810, "Ccori, perfume ambarado floral con notas de rosa blanca, canela dulce y chocolate.", "ccori-parfum", "Destacado"],
  ["454", "Loción Perfumada Ccori 200 ml", "Cuidado personal", "200 ml", 95, 190, "Loción corporal perfumada del aroma Ccori.", "ccori-locion"],
  ["43488", "Aretes Ccori", "Joyería", "1 par", 186, 310, "Aretes bañados en oro amarillo de 24 quilates con finos cristales.", "aretes-ccori"],
  ["81130", "Set Cielo Edición Limitada", "Combos", "EDP 50 ml + jabón 90 g + desodorante 50 g", 377, 840, "Eau de Parfum 50 ml, jabón perfumado 90 g y desodorante perfumado 50 g. Mismo aroma.", "set-cielo", "Set de regalo"],
  ["2211", "Cielo en Rosa Eau de Parfum 50 ml", "Perfumes", "50 ml", 335, 670, "Una interpretación moderna de la rosa con almendras tostadas y almizcle dulce.", "cielo-en-rosa", "Incluye loción"],
  ["2191", "Ícono Eau de Parfum 50 ml", "Perfumes", "50 ml", 335, 670, "Notas de clementina, ylang ylang y sándalo. Incluye loción perfumada.", "icono"],
  ["827", "Mini Set Colonias Soy", "Perfumes", "2 colonias x 60 ml", 143, 260, "Dos colonias Soy Única y Soy Sexy de 60 ml cada una.", "mini-set-soy", "Nuevo"],
  ["906", "Colonia Te Deseo Amor 200 ml", "Perfumes", "200 ml", 130, 260, "Edición limitada con lichi, chocolate blanco y musk.", "te-deseo-amor"],
  ["2187", "Dúo Mix & Chic 2 x 1", "Combos", "2 colonias x 200 ml", 290, 580, "Elige dos colonias Mix & Chic Mango, Berry o Apple Tonic de 200 ml.", "duo-mix-chic", "2 x 1"],
  ["43892", "Collar Astra", "Joyería", "1 unidad", 824, 1030, "Collar bañado en oro amarillo de 24 quilates con cristales. Cód. 43892.", "collar-astra"],
  ["43893", "Aretes Astra", "Joyería", "1 par", 448, 560, "Aretes largos con baño de oro amarillo de 24 quilates. Cód. 43893.", "aretes-astra"],
  ["43898", "Argollas Astra", "Joyería", "1 par · 1.8 cm", 240, 300, "Argollas de 1.8 cm con poste. Cód. 43898.", "argollas-astra"],
  ["43894", "Pulsera Astra", "Joyería", "19 cm", 536, 670, "Pulsera de 19 cm bañada en oro amarillo de 24 quilates. Cód. 43894.", "pulsera-astra"],
  ["781", "Perfect Lip Dúo", "Maquillaje", "Dúo restaurador", 270, 450, "Delineador y suero crayón, dúo para labios con destellos dorados.", "perfect-lip-duo"],
  ["786", "Esmalte de Uñas Cielo", "Maquillaje", "1 unidad", 78, 130, "Esmalte de uñas en tono festivo. Elige entre los tonos disponibles.", "esmalte-cielo"],
  ["181", "Polvos Compactos Antiedad", "Maquillaje", "6.50 g", 195, 390, "Polvos compactos de acabado mate sedoso. Tonos sujetos a disponibilidad.", "polvos-compactos"],
  ["6189", "Paleta de Sombras", "Maquillaje", "11 g", 235, 470, "Paleta de 11 g. Elige entre Sexy Glam, Viva el Color, Alma Rosé y Neutral Nudes.", "paleta-sombras", "Favorito"],
  ["4725", "Max Impact Rímel", "Maquillaje", "11 g", 126, 230, "Máximo volumen y alargamiento, 11 g. Cód. 4725.", "max-impact-rimel", "Nuevo"],
  ["6301", "Súper Lift Rímel Efecto Abanico", "Maquillaje", "6 g", 115, 230, "Rímel de efecto abanico, 6 g. Cód. 6301.", "super-lift-rimel"],
  ["4322", "Hydra-Lip Labial Larga Duración", "Maquillaje", "1 unidad", 132, 220, "Labial de larga duración con manteca de myrica y vitamina E.", "hydra-lip-labial"],
  ["80876", "Set Mini Esenciales Aqua Fix", "Tratamiento facial", "Set x 3 productos", 275, 500, "Set mini: limpiador hidratante en gel, crema ultra hidratante SPF 30 y gel ultra hidratante.", "set-mini-aqua-fix", "Set mini"],
  ["80875", "Set Mini Esenciales Extracto Divino", "Tratamiento facial", "Set x 3 productos", 379, 690, "Set mini con limpiador en espuma, hidratante reparador SPF 20 y crema reparadora.", "set-mini-extracto-divino"],
  ["15", "Crema Rejuvenecedora para Ojos 15 g", "Tratamiento facial", "15 g", 270, 540, "Crema antiedad para el contorno de ojos, día y noche.", "crema-ojos"],
  ["169", "Suero Ultra Hidratante Efecto Relleno", "Tratamiento facial", "30 ml", 335, 670, "Sérum facial de 30 ml con ácido hialurónico.", "suero-ultra-hidratante", "Favorito"],
  ["24", "Crema Antimanchas Día SPF 50+", "Tratamiento facial", "1 unidad", 308, 440, "Crema facial de día con SPF 50+ y acción despigmentante.", "crema-antimanchas-dia"],
  ["3", "Limpiador Acción Antimanchas", "Tratamiento facial", "120 ml", 189, 270, "Limpiador facial de 120 ml para una rutina antimanchas.", "limpiador-antimanchas"],
  ["7971", "Set Antimanchas Día + Limpiador", "Combos", "Crema SPF 50+ + limpiador", 355, 710, "Crema Antimanchas Día SPF 50+ y Limpiador Acción Antimanchas.", "set-antimanchas", "Rutina"],
  ["862", "Loción de Seda Ámbar & Miel", "Cuidado personal", "210 g", 130, 260, "Crema iluminadora perfumada edición limitada, 210 g.", "locion-de-seda"],
  ["802", "Biomilk Crema Corporal L’Essence", "Cuidado personal", "750 ml", 159, 290, "Crema corporal edición limitada, 750 ml.", "biomilk-corporal"],
  ["295", "Colonia L’Essence Orquídea Exótica", "Perfumes", "200 ml", 175, 250, "Colonia edición limitada de 200 ml.", "colonia-orquidea"],
  ["798", "Azúcar Exfoliante Corporal Berry", "Cuidado personal", "350 g", 242, 440, "Exfoliante corporal Mix & Chic de 350 g. También disponible Apple y Mango.", "azucar-exfoliante-berry", "Nuevo"],
  ["79811", "Set Spa Uña de Gato", "Combos", "Exfoliante 200 g + crema de manos 50 g", 230, 460, "Limpiador exfoliante en gel para manos y cuerpo 200 g más crema de manos 50 g.", "set-spa-una-de-gato", "Set"],
  ["710", "Total Block SPF 100 Barra", "Protección solar", "15 g", 165, 300, "Protector solar facial en barra de 15 g, fácil de reaplicar.", "total-block-barra", "Nuevo"],
  ["200", "Ohm Parfum 100 ml", "Perfumes", "100 ml", 435, 870, "Perfume masculino con toronja rosada, salvia y cuero.", "ohm-parfum", "Más vendido"],
  ["79896", "Set Zentro Eau de Parfum + Desodorante", "Combos", "EDP 75 ml + desodorante 50 g", 422, 940, "Zentro Eau de Parfum 75 ml más desodorante perfumado 50 g.", "set-zentro", "Set"],
  ["2041", "Zentro Privé Eau de Parfum 75 ml", "Perfumes", "75 ml", 425, 850, "Aroma ambarado maderoso con azafrán, whisky bourbon y cuero.", "zentro-prive"],
  ["81131", "Set Solo Parfum Edición Limitada", "Combos", "Parfum 80 ml + desodorante 50 g + jabón 90 g", 409, 910, "Solo Parfum 80 ml, desodorante perfumado 50 g y jabón perfumado 90 g.", "set-solo-parfum", "Set de regalo"],
  ["2213", "Solo Elixir Parfum 80 ml", "Perfumes", "80 ml", 370, 740, "Perfume maderoso ambarado. Incluye desodorante perfumado 50 g.", "solo-elixir", "Incluye desodorante"],
  ["207", "Osadía Eau de Parfum 75 ml", "Perfumes", "75 ml", 455, 700, "Perfume maderoso aromático con hierbabuena, café y madera de ébano.", "osadia"],
  ["79892", "Set Arom Eau de Parfum + Desodorante", "Combos", "EDP 90 ml + desodorante 50 g", 355, 790, "Arom Eau de Parfum 90 ml más desodorante perfumado 50 g.", "set-arom", "Set"],
  ["210", "Arom Absolute Eau de Parfum 90 ml", "Perfumes", "90 ml", 350, 700, "Perfume maderoso especiado con limón kaffir, cardamomo y cedro rojo.", "arom-absolute"],
  ["206", "Dendur Eau de Parfum 75 ml", "Perfumes", "75 ml", 420, 700, "Fragancia ambarada especiada con pimienta negra, jengibre y tabaco.", "dendur"],
  ["2201", "Dendur Destiny Eau de Parfum 75 ml", "Perfumes", "75 ml", 420, 700, "Fragancia maderosa ambarada con mandarina dulce, cuero e incienso.", "dendur-destiny"],
  ["216", "Musk Eau de Parfum 2 x 100 ml", "Combos", "2 x 100 ml", 560, 1120, "Promoción 2 x 1: pide un perfume Musk de 100 ml y recibe dos.", "musk-2x1", "2 x 1"],
];

export const products: Product[] = rows.map(([sku, name, category, capacity, campaign, regular, description, slug, badge]) => {
  const info = categoryInfo.find((c) => c.name === category);
  return {
    id: sku,
    sku,
    name,
    category,
    categorySlug: info?.slug ?? categoryBySlug.get("perfumes")!.slug,
    capacity,
    price: campaign,
    catalogPrice: campaign,
    regularPrice: regular,
    stock: 0,
    description,
    image: `/products/clean/${slug}.jpg`,
    badge,
  };
});

export const categories = ["Todos", ...categoryInfo.map((c) => c.name)];

export const getCategory = (name: string) => categoryInfo.find((c) => c.name === name);

export const campaign = {
  name: "C13 Bolivia 2026",
  shortName: "C13",
  period: "5 al 30 de diciembre de 2026",
  extraDiscount: 0,
  catalogFile: "/descargas/Catalogo-Campana-13-Yanbal.xlsx",
};
