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
export type Work = { title: string; description: string; tags: string[]; href: string };

export type Copy = {
  profile: {
    name: string;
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
    sound: string;
    soundOn: string;
    soundOff: string;
    motion: string;
    motionOn: string;
    motionOff: string;
    newTab: string;
    langLabel: string;
    credit: string;
    quick: string;
    resume: string;
    contact: string;
  };
  meta: { title: string; description: string };
};

const links = {
  email: "mailto:ocizaurralde@icloud.com",
  linkedin: "https://www.linkedin.com/in/oizaurra/",
  // GitHub dropped for now (Ocee's call)
};

const en: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    title: "Sustainability Strategist · Brand Founder · Creative Technologist",
    hint: "Scroll to walk through my story in 3D.",
    location: "Miami, FL · English / Español",
    resumeHref: "",
    links: [
      { label: "Email", href: links.email },
      { label: "LinkedIn", href: links.linkedin },
    ],
  },
  resume: [
    {
      spot: "The kiosco",
      period: "2025 – now",
      role: "Founder, Brand & Creative Direction",
      org: "Kiosco · kiosco.us",
      orgHref: "https://kiosco.us",
      points: [
        "Small-batch lifestyle brand.",
        "Each drop rests on a sustainability stack: its material, print and packaging.",
        // TO FILL: a launch, drop or collab you're proud of
      ],
    },
    {
      spot: "The door",
      period: "2024", // TO FILL: start year
      role: "Education",
      org: "Arizona State University",
      points: [
        "B.S. in Sustainability, concentration in energy, 2024.",
        "UX/UI Design Bootcamp, Ironhack.",
        "Tools: system dynamics, Shopify, Adobe Creative Suite, Procreate, Obsidian.",
      ],
    },
    {
      spot: "Solar panels",
      period: "2024 – now", // TO CONFIRM
      role: "Sustainability & Climate Work",
      org: "Independent projects",
      points: [
        "Built El Niño Américas, a map of the 2026–27 El Niño in 17 regions.",
        "Pulls weekly data from NOAA, the UN and national agencies.",
        "Built Caudal, a system dynamics model for running and growing Kiosco.",
        "Studying EDF Corporate Climate Action Essentials.",
        "Finished Course 1 of Meta Social Media Marketing.",
      ],
    },
    {
      spot: "Community garden",
      period: "Now", // TO FILL: start year
      // was "Community & Collaborations"; renamed to match the one item shown.
      // TO DECIDE: add the futbol club proposals and switch back, or keep this.
      role: "Logo and brand design",
      org: "La Teteria", // TO FILL: community, group or partners
      points: [
        "Designed the logo and a vector logo kit for La Teteria's social media team.",
        // TO FILL: futbol club sustainability proposals? an event, workshop or collaboration
      ],
    },
    {
      spot: "The mango tree",
      period: "Always",
      role: "Outside Work & Personal Ethos",
      org: "Photography, sport and the night sky", // TO FILL: what drives you
      points: [
        "Action and sports photography, mostly polo; into astrophotography too.",
        "Bilingual in Spanish and English.",
        // TO FILL: something people remember you by
      ],
    },
  ],
  works: [
    {
      title: "This 3D résumé",
      description: "A scroll-driven 3D portfolio: a solarpunk kiosco house, built with React Three Fiber.",
      tags: ["React", "Three.js", "TypeScript"],
      href: "",
    },
    {
      title: "El Niño Américas",
      description: "Interactive map of the 2026–27 El Niño's impacts across 17 regions, with an animated Pacific cross-section and data sourced weekly in three languages.",
      tags: ["Climate", "Data viz", "3 languages"],
      href: "https://octavio-iz.github.io/El-nino-americas-/",
    },
    {
      title: "Interstellar Object Tracker",
      description: "A 3D map of the three known interstellar objects, 1I, 2I and 3I, and how the Rubin Observatory searches for the next.",
      tags: ["Astronomy", "3D map", "Three.js"],
      href: "https://octavio-iz.github.io/Interstellar-object-tracker/",
    },
    {
      title: "Caudal",
      description: "A system dynamics modeler for planning how Kiosco runs and grows.",
      tags: ["System dynamics"],
      href: "", // TO FILL: link, or keep private
    },
  ],
  ui: {
    works: "Works",
    quick: "Quick links",
    resume: "Résumé",
    contact: "Contact",
    intro: "Intro",
    goTo: (n) => `Go to ${n}`,
    nav: "Section navigation",
    sound: "Sound",
    soundOn: "Sound on",
    soundOff: "Sound off",
    motion: "Motion",
    motionOn: "Motion on",
    motionOff: "Motion paused",
    newTab: "(opens in a new tab)",
    langLabel: "Language",
    credit: "© 2027 Kiosco Studios",
  },
  meta: {
    title: "Octavio Izaurralde · 3D Résumé",
    description:
      "Octavio Izaurralde: sustainability strategy, brand building and creative technology, told through a 3D solarpunk kiosco house.",
  },
};

const es: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    title: "Estratega en sustentabilidad · Fundador de marca · Tecnólogo creativo",
    hint: "Deslizá para recorrer mi historia en 3D.",
    location: "Miami, FL · English / Español",
    resumeHref: "",
    links: [
      { label: "Email", href: links.email },
      { label: "LinkedIn", href: links.linkedin },
    ],
  },
  resume: [
    {
      spot: "El kiosco",
      period: "2025 – hoy",
      role: "Fundador, marca y dirección creativa",
      org: "Kiosco · kiosco.us",
      orgHref: "https://kiosco.us",
      points: [
        "Marca lifestyle en pequeños lotes.",
        "Cada drop se arma sobre un stack de sustentabilidad.",
        "Ese stack: material, estampado y packaging de cada pieza.",
      ],
    },
    {
      spot: "La puerta",
      period: "2024",
      role: "Educación",
      org: "Arizona State University",
      points: [
        "Licenciatura en Sustentabilidad, orientación en energía, 2024.",
        "Bootcamp de Diseño UX/UI, Ironhack.",
        "Herramientas: dinámica de sistemas, Shopify, Obsidian.",
        "Diseño: Adobe Creative Suite, Procreate.",
      ],
    },
    {
      spot: "Paneles solares",
      period: "2024 – hoy",
      role: "Sustentabilidad y clima",
      org: "Proyectos independientes",
      points: [
        "Creé El Niño Américas, un mapa de El Niño 2026–27 en 17 regiones.",
        "Toma datos semanales de NOAA, la ONU y agencias nacionales.",
        "Creé Caudal: dinámica de sistemas para gestionar y hacer crecer Kiosco.",
        "Cursando EDF Corporate Climate Action Essentials.",
        "Terminé el Curso 1 de Meta Social Media Marketing.",
      ],
    },
    {
      spot: "Huerta comunitaria",
      period: "Hoy",
      role: "Diseño de logo y marca",
      org: "La Teteria",
      points: [
        "Diseñé el logo y un kit vectorial para el equipo de redes de La Teteria.",
      ],
    },
    {
      spot: "El mango",
      period: "Siempre",
      role: "Fuera del trabajo y filosofía personal",
      org: "Fotografía, deporte y el cielo nocturno",
      points: [
        "Fotografía de acción y deportes, sobre todo polo; también astrofotografía.",
        "Bilingüe en español e inglés.",
      ],
    },
  ],
  works: [
    {
      title: "Este currículum 3D",
      description: "Un portfolio 3D que se recorre deslizando: una casa-kiosco solarpunk, hecha con React Three Fiber.",
      tags: ["React", "Three.js", "TypeScript"],
      href: "",
    },
    {
      title: "El Niño Américas",
      description: "Mapa interactivo de los impactos de El Niño 2026–27 en 17 regiones, con un corte animado del Pacífico y datos actualizados cada semana en tres idiomas.",
      tags: ["Clima", "Visualización de datos", "3 idiomas"],
      href: "https://octavio-iz.github.io/El-nino-americas-/",
    },
    {
      title: "Rastreador de objetos interestelares",
      description: "Un mapa 3D de los tres objetos interestelares conocidos, 1I, 2I y 3I, y de cómo el Observatorio Rubin busca el próximo.",
      tags: ["Astronomía", "Mapa 3D", "Three.js"],
      href: "https://octavio-iz.github.io/Interstellar-object-tracker/",
    },
    {
      title: "Caudal",
      description: "Un modelador de dinámica de sistemas para planificar cómo funciona y crece Kiosco.",
      tags: ["Dinámica de sistemas"],
      href: "",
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
    sound: "Sonido",
    soundOn: "Sonido sí",
    soundOff: "Sonido no",
    motion: "Movimiento",
    motionOn: "Movimiento sí",
    motionOff: "Movimiento en pausa",
    newTab: "(se abre en una pestaña nueva)",
    langLabel: "Idioma",
    credit: "© 2027 Kiosco Studios",
  },
  meta: {
    title: "Octavio Izaurralde · Currículum 3D",
    description:
      "Octavio Izaurralde: estrategia de sustentabilidad, creación de marca y tecnología creativa, contadas a través de una casa-kiosco solarpunk en 3D.",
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
