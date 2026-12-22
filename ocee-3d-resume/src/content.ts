// ─────────────────────────────────────────────────────────────
// All the words on the site live here, in English (en) and Spanish (es).
// Edit this file only. Keep both languages in step.
// Lines Ocee still has to fill in are noted as TO FILL and kept off the site.
// ─────────────────────────────────────────────────────────────

export type Lang = "en" | "es";

// Exactly five entries, one per camera stop. Each stop looks at a part of the
// house, in this order: kiosco, front door, solar roof, community garden,
// mango tree bench. `spot` is the name of that part.
export type ResumeEntry = {
  spot: string;
  period: string;
  role: string;
  org: string;
  orgHref?: string; // makes the organisation line a link
  points: string[];
};

// href "" means no link yet: the card shows without being clickable.
// detail: the second line on the projects sheet; thumb: its picture (in public/thumbs)
export type Work = { title: string; description: string; detail: string; thumb: string; tags: string[]; href: string };

export type Copy = {
  profile: {
    name: string;
    // the big title on the opening view (Ocee, Dec 21: "about Octavio")
    heading: string;
    title: string;
    // the small "scroll" prompt under the title
    hint: string;
    location: string;
    links: { label: string; href: string }[];
    // résumé PDF; "" hides the Résumé button until there is one
    resumeHref: string;
  };
  resume: ResumeEntry[];
  works: Work[];
  ui: {
    works: string;
    intro: string;
    goTo: (name: string) => string;
    nav: string;
    // keyboard only: jumps past the top buttons
    skip: string;
    soundOn: string;
    soundOff: string;
    motion: string;
    motionOn: string;
    motionOff: string;
    newTab: string;
    langLabel: string;
    credit: string;
    // the prompt under the projects block on the last stop
    keepScrolling: string;
    // the link label on the right of each project row
    open: string;
    // read out while the 3D loads
    loading: string;
    // the short scroll prompt at the bottom of the screen
    scroll: string;
    quick: string;
    resume: string;
    contact: string;
  };
  meta: { title: string; description: string };
};

const links = {
  email: "mailto:ocizaurralde@icloud.com",
  linkedin: "https://www.linkedin.com/in/oizaurra/",
  // GitHub back as an icon in the top bar (Ocee, Dec 21)
  github: "https://github.com/octavio-iz",
};

const en: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    heading: "about Octavio",
    // the short bio under the title (Ocee, Dec 21)
    title: "I'm Octavio, a sustainability designer and founder working where climate data meets storytelling. I'm interested in making invisible systems visible, so people can see them and act on them.",
    hint: "Scroll to walk through my story in 3D.",
    location: "Miami, FL",
    resumeHref: "",
    links: [
      { label: "Email", href: links.email },
      { label: "LinkedIn", href: links.linkedin },
      { label: "GitHub", href: links.github },
    ],
  },
  resume: [
    {
      spot: "The kiosco",
      period: "2025 – now",
      role: "Founder & creative director",
      org: "Kiosco",
      // no link on the kiosco card (Ocee, Dec 21)
      points: [
        "Small batch lifestyle brand: tees, caps, totes, prints and art.",
        "Sets each drop's sustainability stack: the material, print and packaging.",
        "Designs and curates artist collabs.",
      ],
    },
    {
      spot: "The door",
      period: "2024", // TO FILL: start year
      role: "Education",
      org: "Arizona State University · Ironhack",
      points: [
        "B.S. in Sustainability, concentration in energy, 2024.",
        "UX/UI Design Bootcamp, Ironhack.",
        "Currently: Meta Social Media Marketing and EDF Corporate Climate Action Essentials.",
        "Tools: Shopify, Adobe Creative Suite, Procreate, Obsidian.",
      ],
    },
    {
      // trial: the solar panels and community garden stops merged into one
      spot: "Roof and garden",
      period: "2024 – now", // TO CONFIRM
      role: "Climate, data, design",
      org: "Independent projects",
      points: [
        "Built El Niño Américas, a bilingual public map of the 2026–27 El Niño in 20 regions, with weekly data from NOAA, the UN and national agencies.",
        "Built Interstellar Object Tracker, a 3D map of the three known interstellar objects.",
        "Built La Copa Caliente, a bilingual dashboard that scores all 104 matches of the 2026 World Cup by host-city heat.",
      ],
    },
    {
      spot: "The mango tree",
      period: "Always",
      role: "Interests",
      org: "Visual arts and speculative futures",
      points: [
        "Solarpunk futures: cities that run on sun, shade and shared gardens.",
        "Photography: polo and nature.",
        "Sports sustainability initiatives.",
        // TO FILL: something people remember you by
      ],
    },
  ],
  works: [
    {
      // the page is public/el-nino-americas/index.html: keep its facts in step
      title: "El Niño Américas",
      description: "Bilingual public map of the 2026–27 El Niño's impacts in 20 regions. Updated weekly with data from NOAA, the UN and national agencies.",
      detail: "Each region is colored by hazard or by who is most at risk, and the event's strength is tracked against NOAA's forecast. Weekly news, plain-language explainers and the history and data sit alongside the map.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Climate", "Data viz", "Bilingual"],
      href: "./el-nino-americas/?lang=en",
    },
    {
      // the page is public/interstellar/index.html: keep its facts in step
      title: "Interstellar Object Tracker",
      description: "3D map of the three known interstellar objects, using NASA JPL orbit data. Shows where each one is today, and how many more the Rubin Observatory may find.",
      detail: "A watchlist gives each object's speed and distance from the Sun today, plus two candidate interstellar meteors. A timeline covers the three discoveries from 2017 to 2025, with data, news and sources views.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomy", "3D map", "Three.js"],
      href: "./interstellar/?lang=en",
    },
    {
      title: "La Copa Caliente",
      description: "Bilingual dashboard that scores all 104 matches of the 2026 FIFA World Cup by heat, across 16 host cities in the USA, Mexico and Canada.",
      detail: "Each match is scored by how far the host city's gameday high ran above its own 1961–1990 normal (ERA5), averaged per match, with a D3 tournament trend chart and a newsfeed.",
      thumb: "./thumbs/copa-caliente.webp",
      tags: ["Climate data", "D3.js", "Data visualization"],
      href: "https://octavio-iz.github.io/Copa-Caliente/",
    },
    {
      // the page is public/kiosco/index.html: keep its words in step
      title: "Kiosco",
      description: "Small batch lifestyle brand: tees, caps, totes, prints and art.",
      detail: "Founder, brand and creative direction, since 2025. Every drop gets a sustainability stack: the material, print and packaging.",
      thumb: "./thumbs/kiosco.webp",
      tags: ["Brand", "Creative direction", "Small batch"],
      href: "./kiosco/?lang=en",
    },
    {
      // the page is public/sustainability-stack/index.html: keep its words in step
      title: "The sustainability stack",
      description: "A t-shirt described the way software describes itself: in three layers, Material, Print and Packaging.",
      detail: "Borrowed from the tech stack, with the brands that did it before.",
      thumb: "./thumbs/sustainability-stack.webp",
      tags: ["Sustainability", "Concept", "Information design"],
      href: "./sustainability-stack/?lang=en",
    },
    {
      title: "La Tetería brand guidelines",
      description: "Brand guidelines for La Tetería: main logo, five logo versions, five brand colors and usage rules.",
      detail: "It began as a logo hand-drawn in Procreate for Instagram and grew into a vector kit for its social media team.",
      thumb: "./thumbs/la-teteria.webp",
      tags: ["Brand guidelines", "Logo design", "Vector"],
      href: "./la-teteria/?lang=en",
    },
    {
      // the page is public/polo/index.html: keep its words in step
      title: "Wellington Polo Season, 2026",
      description: "Black-and-white action photography from the 2026 Wellington polo season.",
      detail: "A 10-photo monochrome series shot fieldside during the 2026 Wellington polo season.",
      thumb: "./thumbs/polo.webp",
      tags: ["Photography", "Sports photography"],
      href: "./polo/?lang=en",
    },
    {
      // the page is public/3d-resume/index.html: keep its facts in step
      title: "This 3D résumé",
      description: "This site: a scroll-driven 3D résumé set in a solarpunk kiosco house. Built with React, Three.js and TypeScript, in English and Spanish.",
      detail: "Four stops around the house cover the kiosco, education, climate and design projects, and other interests. The whole scene is modeled in code, from the kiosco and garden to the mango tree and a passing 2CV.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
      href: "./3d-resume/?lang=en",
    },
  ],
  ui: {
    works: "Projects",
    quick: "Quick links",
    resume: "Résumé",
    contact: "Contact",
    intro: "Intro",
    goTo: (n) => `Go to ${n}`,
    nav: "Section navigation",
    skip: "Skip to content",
    soundOn: "Sound on",
    soundOff: "Sound off",
    motion: "Motion",
    motionOn: "Motion on",
    motionOff: "Motion paused",
    newTab: "(opens in a new tab)",
    langLabel: "Language",
    credit: "© 2026 Kiosco Studios",
    keepScrolling: "Keep scrolling",
    open: "Visit",
    loading: "Loading the 3D scene",
    scroll: "Scroll",
  },
  meta: {
    title: "about Octavio",
    description:
      "Octavio Izaurralde: sustainability, climate data and brand storytelling, told through a 3D kiosco house in Miami.",
  },
};

const es: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    heading: "sobre Octavio",
    title: "Soy Octavio, diseñador y fundador en sustentabilidad, y trabajo donde los datos climáticos se encuentran con la narrativa. Me interesa hacer visibles los sistemas invisibles, para que la gente pueda verlos y actuar sobre ellos.",
    hint: "Deslizá para recorrer mi historia en 3D.",
    location: "Miami, FL",
    resumeHref: "",
    links: [
      { label: "Email", href: links.email },
      { label: "LinkedIn", href: links.linkedin },
      { label: "GitHub", href: links.github },
    ],
  },
  resume: [
    {
      spot: "El kiosco",
      period: "2025 – hoy",
      role: "Fundador y director creativo",
      org: "Kiosco",
      // no link on the kiosco card (Ocee, Dec 21)
      points: [
        "Marca de estilo de vida en tiradas chicas: camisetas, gorras, bolsas, láminas y arte.",
        "Defino los criterios de cada colección: material, estampado y empaque.",
        "Diseño y curo colaboraciones con artistas.",
      ],
    },
    {
      spot: "La puerta",
      period: "2024",
      role: "Educación",
      org: "Arizona State University · Ironhack",
      points: [
        "Licenciatura en Sustentabilidad, orientación en energía, 2024.",
        "Bootcamp de Diseño UX/UI, Ironhack.",
        "Cursando ahora: Meta Social Media Marketing y EDF Corporate Climate Action Essentials.",
        "Herramientas: Shopify, Adobe Creative Suite, Procreate, Obsidian.",
      ],
    },
    {
      spot: "Techo y huerta",
      period: "2024 – hoy",
      role: "Clima, datos, diseño",
      org: "Proyectos independientes",
      points: [
        "Creé El Niño Américas, un mapa público bilingüe de El Niño 2026–27 en 20 regiones, con datos semanales de NOAA, la ONU y agencias nacionales.",
        "Creé el Rastreador de objetos interestelares, un mapa 3D de los tres que se conocen.",
        "Creé La Copa Caliente, un panel bilingüe que puntúa los 104 partidos del Mundial 2026 según el calor en cada ciudad sede.",
      ],
    },
    {
      spot: "El mango",
      period: "Siempre",
      role: "Intereses",
      org: "Artes visuales y futuros especulativos",
      points: [
        "Futuros solarpunk: ciudades que funcionan con sol, sombra y huertas compartidas.",
        "Fotografía: polo y naturaleza.",
        "Iniciativas de sustentabilidad en el deporte.",
      ],
    },
  ],
  works: [
    {
      title: "El Niño Américas",
      description: "Mapa público bilingüe de los impactos de El Niño 2026–27 en 20 regiones. Se actualiza cada semana con datos de NOAA, la ONU y agencias nacionales.",
      detail: "Cada región se colorea por amenaza o por quiénes corren más riesgo, y la fuerza del evento se sigue frente al pronóstico de NOAA. Junto al mapa hay noticias semanales, explicaciones en lenguaje simple y la historia y los datos.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Clima", "Visualización de datos", "Bilingüe"],
      href: "./el-nino-americas/?lang=es",
    },
    {
      title: "Rastreador de objetos interestelares",
      description: "Mapa 3D de los tres objetos interestelares conocidos, con datos de órbita de NASA JPL. Muestra dónde está cada uno hoy y cuántos más podría encontrar el Observatorio Rubin.",
      detail: "Una lista da la velocidad y la distancia al Sol de cada objeto hoy, más dos meteoros interestelares candidatos. Una línea de tiempo recorre los tres descubrimientos de 2017 a 2025, con vistas de datos, noticias y fuentes.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomía", "Mapa 3D", "Three.js"],
      href: "./interstellar/?lang=es",
    },
    {
      title: "La Copa Caliente",
      description: "Panel bilingüe que puntúa los 104 partidos del Mundial 2026 de la FIFA según el calor, en 16 ciudades sede de Estados Unidos, México y Canadá.",
      detail: "Cada partido se puntúa por cuánto superó la máxima del día en la ciudad sede a su propia normal de 1961–1990 (ERA5), con promedio por partido, un gráfico de tendencia del torneo en D3 y un canal de noticias.",
      thumb: "./thumbs/copa-caliente.webp",
      tags: ["Datos climáticos", "D3.js", "Visualización de datos"],
      href: "https://octavio-iz.github.io/Copa-Caliente/",
    },
    {
      title: "Kiosco",
      description: "Marca de estilo de vida en tiradas chicas: camisetas, gorras, bolsas, láminas y arte.",
      detail: "Fundador, marca y dirección creativa, desde 2025. Cada colección tiene sus criterios de sustentabilidad: material, estampado y empaque.",
      thumb: "./thumbs/kiosco.webp",
      tags: ["Marca", "Dirección creativa", "Tiradas chicas"],
      href: "./kiosco/?lang=es",
    },
    {
      title: "El stack de sustentabilidad",
      description: "Una camiseta descripta como se describe el software: en tres capas, Material, Estampado y Empaque.",
      detail: "Una idea tomada del stack tecnológico, con las marcas que lo hicieron antes.",
      thumb: "./thumbs/sustainability-stack.webp",
      tags: ["Sustentabilidad", "Concepto", "Diseño de información"],
      href: "./sustainability-stack/?lang=es",
    },
    {
      title: "Guía de marca de La Tetería",
      description: "Guía de marca para La Tetería: logo principal, cinco versiones, cinco colores y reglas de uso.",
      detail: "Empezó como un logo dibujado a mano en Procreate para Instagram y creció hasta ser un kit vectorial para su equipo de redes.",
      thumb: "./thumbs/la-teteria.webp",
      tags: ["Guía de marca", "Diseño de logo", "Vector"],
      href: "./la-teteria/?lang=es",
    },
    {
      title: "Temporada de Polo Wellington, 2026",
      description: "Fotografía de acción en blanco y negro de la temporada de polo de Wellington 2026.",
      detail: "Una serie monocroma de 10 fotos tomadas desde la cancha durante la temporada de polo de Wellington 2026.",
      thumb: "./thumbs/polo.webp",
      tags: ["Fotografía", "Fotografía deportiva"],
      href: "./polo/?lang=es",
    },
    {
      title: "Este currículum 3D",
      description: "Este sitio: un currículum 3D en una casa-kiosco solarpunk. Hecho con React, Three.js y TypeScript, en inglés y español.",
      detail: "Cuatro paradas alrededor de la casa cubren el kiosco, los estudios, los proyectos de clima y diseño, y otros intereses. Toda la escena está modelada en código, del kiosco y la huerta al mango y un 2CV que pasa.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
      href: "./3d-resume/?lang=es",
    },
  ],
  ui: {
    works: "Proyectos",
    quick: "Accesos rápidos",
    resume: "CV",
    contact: "Contacto",
    intro: "Inicio",
    goTo: (n) => `Ir a ${n}`,
    nav: "Navegación por secciones",
    skip: "Saltar al contenido",
    soundOn: "Sonido sí",
    soundOff: "Sonido no",
    motion: "Movimiento",
    motionOn: "Movimiento sí",
    motionOff: "Movimiento en pausa",
    newTab: "(se abre en una pestaña nueva)",
    langLabel: "Idioma",
    credit: "© 2026 Kiosco Studios",
    keepScrolling: "Seguí deslizando",
    open: "Visitar",
    loading: "Cargando la escena 3D",
    scroll: "Deslizá",
  },
  meta: {
    title: "sobre Octavio",
    description:
      "Octavio Izaurralde: sustentabilidad, datos climáticos y narrativa de marca, contados en una casa-kiosco 3D en Miami.",
  },
};

export const copy: Record<Lang, Copy> = { en, es };

// ?lang=es in the link wins, then the visitor's last pick, then the browser.
export function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "es") return q;
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "en" || saved === "es") return saved;
  } catch {
    /* storage blocked */
  }
  return navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
}

export function saveLang(l: Lang) {
  try {
    localStorage.setItem("lang", l);
  } catch {
    /* storage blocked */
  }
}

// Number of scroll stops: hero + one per résumé entry + Works.
export const STOPS = copy.en.resume.length + 2;
