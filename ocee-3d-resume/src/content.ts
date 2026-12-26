// ─────────────────────────────────────────────────────────────
// All the words on the site live here, in English (en) and Spanish (es).
// Edit this file only. Keep both languages in step.
// Lines Ocee still has to fill in are noted as TO FILL and kept off the site.
// ─────────────────────────────────────────────────────────────

export type Lang = "en" | "es";

// A line on a card: plain text, or text followed by a small arrow that opens
// the project it's about (same address as in `works`; `name` is for the
// arrow's label).
export type Point = string | { text: string; name: string; href: string };

// Exactly five entries, one per camera stop. Each stop looks at a part of the
// house, in this order: kiosco, front door, solar roof, community garden,
// mango tree bench. `spot` is the name of that part.
export type ResumeEntry = {
  spot: string;
  period: string;
  role: string;
  org: string;
  orgHref?: string; // makes the organisation line a link
  points: Point[];
};

// href "" means no link yet: the card shows without being clickable.
// data: one small line naming the data sources, in the dashboard's own words (Ocee, Dec 24)
// detail: the second line on the projects sheet; thumb: its picture (in public/thumbs)
// `group` sits on the first project of each group and becomes its small heading
export type Work = { group?: string; title: string; description: string; detail: string; data?: string; thumb: string; tags: string[]; href: string };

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
    // no résumé PDF on the site: people email for it (Ocee, Dec 23); "" hides the button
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
    // the last line, above the credit: asks for the résumé by email
    resumeAsk: string;
    resumeMail: string;
    credit: string;
    // the prompt under the projects block on the last stop
    keepScrolling: string;
    // the pop-up a project page opens in
    close: string;
    fullPage: string;
    // the link label on the right of each project row
    open: string;
    // spoken for the arrow after a project on a card
    openProject: (name: string) => string;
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
    title: "I'm a sustainability designer and founder of Kiosco. I'm interested in bringing design, science and business together to make sustainable choices easier.",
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
        "Lifestyle brand: tees, caps, totes, prints and art.",
        { text: "Sets each drop's sustainability stack: the material, print and packaging.", name: "The sustainability stack", href: "./sustainability-stack/?lang=en" },
        "A small-batch lab: 13 releases since July 2025, seven of them artist collabs.",
      ],
    },
    {
      spot: "The door",
      period: "2024", // TO FILL: start year
      role: "Education & experience",
      org: "Arizona State University · Ironhack",
      points: [
        "B.S. in Sustainability, concentration in energy, 2024.",
        "UX/UI Design Bootcamp, Ironhack.",
        // same fact as the sustainability stack page (Ocee, Dec 23: include it)
        "Earlier: QA analyst at Electronic Arts.",
        "Tools: Shopify, Adobe Creative Suite, Procreate.",
        "React, Three.js and D3, built with AI coding in Claude Code and Antigravity.",
      ],
    },
    {
      // trial: the solar panels and community garden stops merged into one
      spot: "Roof and garden",
      period: "2024 – now", // TO CONFIRM
      role: "Sustainability, data, design",
      org: "Independent projects",
      points: [
        { text: "El Niño Américas: a bilingual public map of the 2026–27 El Niño in 20 regions, with weekly data from NOAA, the UN and national agencies.", name: "El Niño Américas", href: "./el-nino-americas/?lang=en" },
        { text: "Interstellar Object Tracker: a true-scale 3D map of the three known objects from other stars.", name: "Interstellar Object Tracker", href: "./interstellar/?lang=en" },
        { text: "La Copa Caliente: a bilingual dashboard that scores all 104 matches of the 2026 World Cup by host-city heat.", name: "La Copa Caliente", href: "https://octavio-iz.github.io/Copa-Caliente/" },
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
        "Clean energy for homes and cities.",
        // TO FILL: something people remember you by
      ],
    },
  ],
  works: [
    {
      group: "Dashboards",
      title: "La Copa Caliente",
      description: "How hot was each match of the 2026 World Cup? All 104, scored against each host city’s own normal.",
      detail: "Each score is how far the gameday high ran above the city’s 1961–1990 normal (ERA5). 16 host cities, a trend chart and a newsfeed, in English and Spanish.",
      data: "Data: ERA5 via Open-Meteo, and FIFA’s match calendar.",
      thumb: "./thumbs/copa-caliente.webp",
      tags: ["Climate data", "Sports & climate", "D3.js", "Data visualization"],
      href: "https://octavio-iz.github.io/Copa-Caliente/",
    },
    {
      // the page is public/el-nino-americas/index.html: keep its facts in step
      title: "El Niño Américas",
      description: "Where the 2026–27 El Niño is hitting, and who is most at risk, in 20 regions of the Americas. Updated every week.",
      detail: "A globe follows the heat from the Pacific to the people affected, in five steps, with a 3D model of the ocean.",
      data: "Data: NOAA, INFORM, UN OCHA, IPC and Peru’s ENFEN.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Climate", "Data viz", "Bilingual"],
      href: "./el-nino-americas/?lang=en",
    },
    {
      // the page is public/interstellar/index.html: keep its facts in step
      title: "Interstellar Object Tracker",
      description: "Three known objects have come from other stars. See where each one is today.",
      detail: "One true-scale 3D map from NASA JPL orbit data, with how we know they came from other stars and a forecast of how many more the Rubin Observatory may find. Light and dark versions.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomy", "3D map", "Data viz"],
      href: "./interstellar/?lang=en",
    },
    {
      // the page is public/3d-resume/index.html: keep its facts in step
      group: "Brand and design",
      title: "3D résumé",
      description: "The house you just walked around, and how it was made.",
      detail: "Built with React, Three.js and TypeScript. The house, garden, trees and passing 2CV are modeled in code; the two people are model files.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
      href: "./3d-resume/?lang=en",
    },
    {
      // the page is public/kiosco/index.html: keep its words in step
      title: "Kiosco",
      description: "Small batch lifestyle brand: tees, caps, totes, prints and art.",
      detail: "I founded it in 2025 and direct the brand and the creative work. Every drop gets a sustainability stack: the material, print and packaging.",
      thumb: "./thumbs/kiosco.webp",
      tags: ["Brand", "Creative direction", "Small batch"],
      href: "./kiosco/?lang=en",
    },
    {
      // the page is public/sustainability-stack/index.html: keep its words in step
      title: "The sustainability stack",
      description: "What is a t-shirt made of? Three layers answer: Material, Print and Packaging.",
      detail: "An idea borrowed from the tech stack, with the brands that published product facts before.",
      thumb: "./thumbs/sustainability-stack.webp",
      tags: ["Sustainability", "Product transparency", "Information design"],
      href: "./sustainability-stack/?lang=en",
    },
    {
      // the page is public/energetic-resilience/index.html: keep its words in step
      title: "Energetic Resilience",
      description: "Merch for a band that doesn’t exist: climate wins, posed as tour dates.",
      detail: "A Kiosco tee from June 2026 for the Farewell to Fossils World Tour ’26. The tour is made up; its ten dates point to real events, each with a source.",
      thumb: "./thumbs/energetic-resilience.webp",
      tags: ["T-shirt design", "Climate storytelling", "Renewable energy"],
      href: "./energetic-resilience/?lang=en",
    },
    {
      title: "La Tetería brand guidelines",
      description: "The look of a new tea house in Río Ceballos, Argentina.",
      detail: "It began as a logo hand-drawn in Procreate for Instagram and grew into a vector kit: five logo versions, five colors and usage rules.",
      thumb: "./thumbs/la-teteria.webp",
      tags: ["Brand guidelines", "Logo design", "Vector"],
      href: "./la-teteria/?lang=en",
    },
    {
      // the page is public/polo/index.html: keep its words in step
      title: "Wellington Polo Season, 2026",
      description: "Full gallops, turf dust and quiet moments between chukkers, in black and white.",
      detail: "Ten photos, shot fieldside in Florida.",
      thumb: "./thumbs/polo.webp",
      tags: ["Photography", "Sports photography"],
      href: "./polo/?lang=en",
    },
  ],
  ui: {
    works: "Projects",
    quick: "Quick links",
    resume: "Résumé",
    // hover text of the mail icon (Ocee, Dec 23): the résumé is by email only
    contact: "Contact for résumé",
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
    resumeAsk: "Want my résumé?",
    resumeMail: "Email me",
    credit: "© 2026 Kiosco Studios",
    keepScrolling: "Keep scrolling",
    close: "Close",
    fullPage: "Open full page",
    open: "Visit",
    openProject: (n) => `Open ${n}`,
    loading: "Loading the 3D scene",
    scroll: "Scroll",
  },
  meta: {
    title: "about Octavio",
    description:
      "Design and sustainability projects, a small batch brand and photography by Octavio Izaurralde. Take a walk around the 3D kiosco house.",
  },
};

const es: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    heading: "sobre Octavio",
    title: "Soy diseñador en sustentabilidad y fundador de Kiosco. Me interesa unir diseño, ciencia y negocios para que elegir lo sustentable sea más fácil.",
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
        "Marca de estilo de vida: remeras, gorras, totes, láminas y arte.",
        { text: "Defino el stack de sustentabilidad de cada colección: material, estampado y empaque.", name: "El stack de sustentabilidad", href: "./sustainability-stack/?lang=es" },
        "Un laboratorio de tiradas chicas: 13 lanzamientos desde julio de 2025, siete con artistas.",
      ],
    },
    {
      spot: "La puerta",
      period: "2024",
      role: "Formación y experiencia",
      org: "Arizona State University · Ironhack",
      points: [
        "Licenciatura en Sustentabilidad, orientación en energía, 2024.",
        "Bootcamp de Diseño UX/UI, Ironhack.",
        "Antes: analista de QA en Electronic Arts.",
        "Herramientas: Shopify, Adobe Creative Suite, Procreate.",
        "React, Three.js y D3, con código hecho con IA en Claude Code y Antigravity.",
      ],
    },
    {
      spot: "Techo y huerta",
      period: "2024 – hoy",
      role: "Sustentabilidad, datos, diseño",
      org: "Proyectos independientes",
      points: [
        { text: "El Niño Américas: un mapa público bilingüe de El Niño 2026–27 en 20 regiones, con datos semanales de NOAA, la ONU y agencias nacionales.", name: "El Niño Américas", href: "./el-nino-americas/?lang=es" },
        { text: "Rastreador de objetos interestelares: un mapa 3D a escala real de los tres que se conocen.", name: "Rastreador de objetos interestelares", href: "./interstellar/?lang=es" },
        { text: "La Copa Caliente: un panel bilingüe que puntúa los 104 partidos del Mundial 2026 según el calor en cada ciudad sede.", name: "La Copa Caliente", href: "https://octavio-iz.github.io/Copa-Caliente/" },
      ],
    },
    {
      spot: "El árbol de mango",
      period: "Siempre",
      role: "Intereses",
      org: "Artes visuales y futuros especulativos",
      points: [
        "Futuros solarpunk: ciudades que funcionan con sol, sombra y huertas compartidas.",
        "Fotografía: polo y naturaleza.",
        "Iniciativas de sustentabilidad en el deporte.",
        "Energía limpia para hogares y ciudades.",
      ],
    },
  ],
  works: [
    {
      group: "Dashboards",
      title: "La Copa Caliente",
      description: "¿Cuánto calor hizo en cada partido del Mundial 2026? Los 104, comparados con lo normal en cada ciudad sede.",
      detail: "El puntaje es cuánto superó la máxima del día a la normal de 1961–1990 de la ciudad (ERA5). 16 sedes, un gráfico de tendencia y noticias, en inglés y español.",
      data: "Datos: ERA5 vía Open-Meteo y el calendario de FIFA.",
      thumb: "./thumbs/copa-caliente.webp",
      tags: ["Datos climáticos", "Deporte y clima", "D3.js", "Visualización de datos"],
      href: "https://octavio-iz.github.io/Copa-Caliente/",
    },
    {
      title: "El Niño Américas",
      description: "Dónde está pegando El Niño 2026–27 y quiénes corren más riesgo, en 20 regiones de América. Se actualiza cada semana.",
      detail: "Un globo sigue el calor desde el Pacífico hasta la gente afectada, en cinco pasos, con un modelo 3D del océano.",
      data: "Datos: NOAA, INFORM, OCHA de la ONU, IPC y ENFEN de Perú.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Clima", "Visualización de datos", "Bilingüe"],
      href: "./el-nino-americas/?lang=es",
    },
    {
      title: "Rastreador de objetos interestelares",
      description: "Se conocen tres objetos que llegaron de otras estrellas. Mirá dónde está hoy cada uno.",
      detail: "Un mapa 3D a escala real con datos de órbita de NASA JPL, cómo sabemos que vienen de otras estrellas y cuántos más podría encontrar el Observatorio Rubin. En versión clara y oscura.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomía", "Mapa 3D", "Visualización de datos"],
      href: "./interstellar/?lang=es",
    },
    {
      group: "Marca y diseño",
      title: "Currículum 3D",
      description: "La casa que acabás de recorrer, y cómo se hizo.",
      detail: "Hecha con React, Three.js y TypeScript. La casa, la huerta, los árboles y el 2CV que pasa están modelados en código; las dos personas son archivos de modelo.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
      href: "./3d-resume/?lang=es",
    },
    {
      title: "Kiosco",
      description: "Marca de estilo de vida en tiradas chicas: remeras, gorras, totes, láminas y arte.",
      detail: "La fundé en 2025 y dirijo la marca y lo creativo. Cada colección tiene su stack de sustentabilidad: material, estampado y empaque.",
      thumb: "./thumbs/kiosco.webp",
      tags: ["Marca", "Dirección creativa", "Tiradas chicas"],
      href: "./kiosco/?lang=es",
    },
    {
      title: "El stack de sustentabilidad",
      description: "¿De qué está hecha una remera? Responden tres capas: Material, Estampado y Empaque.",
      detail: "Una idea prestada del stack tecnológico, con las marcas que publicaron estos datos antes.",
      thumb: "./thumbs/sustainability-stack.webp",
      tags: ["Sustentabilidad", "Transparencia de producto", "Diseño de información"],
      href: "./sustainability-stack/?lang=es",
    },
    {
      title: "Energetic Resilience",
      description: "Merch de una banda que no existe: logros climáticos como fechas de gira.",
      detail: "Una remera de Kiosco de junio de 2026 para la gira Farewell to Fossils World Tour ’26. La gira es inventada; sus diez fechas señalan hechos reales, cada uno con su fuente.",
      thumb: "./thumbs/energetic-resilience.webp",
      tags: ["Diseño de remeras", "Narrativa climática", "Energía renovable"],
      href: "./energetic-resilience/?lang=es",
    },
    {
      title: "Guía de marca de La Tetería",
      description: "La imagen de una nueva casa de té en Río Ceballos, Argentina.",
      detail: "Empezó como un logo dibujado a mano en Procreate para Instagram y creció hasta ser un kit vectorial: cinco versiones, cinco colores y reglas de uso.",
      thumb: "./thumbs/la-teteria.webp",
      tags: ["Guía de marca", "Diseño de logo", "Vector"],
      href: "./la-teteria/?lang=es",
    },
    {
      title: "Temporada de Polo Wellington, 2026",
      description: "Galope tendido, polvo y momentos de calma entre chukkers, en blanco y negro.",
      detail: "Diez fotos, tomadas al borde de la cancha en Florida.",
      thumb: "./thumbs/polo.webp",
      tags: ["Fotografía", "Fotografía deportiva"],
      href: "./polo/?lang=es",
    },
  ],
  ui: {
    works: "Proyectos",
    quick: "Accesos rápidos",
    resume: "CV",
    contact: "Contacto para CV",
    intro: "Inicio",
    goTo: (n) => `Ir a ${n}`,
    nav: "Navegación por secciones",
    skip: "Saltar al contenido",
    soundOn: "Con sonido",
    soundOff: "Sin sonido",
    motion: "Movimiento",
    motionOn: "Movimiento sí",
    motionOff: "Movimiento en pausa",
    newTab: "(se abre en una pestaña nueva)",
    langLabel: "Idioma",
    resumeAsk: "¿Querés mi CV?",
    resumeMail: "Escribime",
    credit: "© 2026 Kiosco Studios",
    keepScrolling: "Seguí deslizando",
    close: "Cerrar",
    fullPage: "Abrir la página",
    open: "Visitar",
    openProject: (n) => `Abrir ${n}`,
    loading: "Cargando la escena 3D",
    scroll: "Deslizá",
  },
  meta: {
    title: "sobre Octavio",
    description:
      "Proyectos de diseño y sustentabilidad, una marca en tiradas chicas y fotografía, por Octavio Izaurralde. Date una vuelta por la casa-kiosco en 3D.",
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
