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
    sound: string;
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
    title: "I'm Octavio, a sustainability founder and designer working where climate meets storytelling. I'm interested in making invisible systems visible, and turning sustainability into something people can see and act upon.",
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
      role: "Founder, Brand & Creative Direction",
      org: "Kiosco · kiosco.us",
      // no link on the kiosco card (Ocee, Dec 21)
      points: [
        "Sustainable streetwear brand: tees, caps, totes, prints and art.",
        "Sets each drop's sustainability stack: the material, print and packaging.",
        // TO FILL: a launch, drop or collab you're proud of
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
        "Finished Course 1 of Meta Social Media Marketing.",
        "Tools: system dynamics, Shopify, Adobe Creative Suite, Procreate, Obsidian.",
      ],
    },
    {
      // trial: the solar panels and community garden stops merged into one
      spot: "Roof and garden",
      period: "2024 – now", // TO CONFIRM
      role: "Climate data and design projects",
      org: "Independent projects · La Teteria",
      points: [
        "Built El Niño Américas, a public map of the 2026–27 El Niño in 17 regions, in 3 languages.",
        "Sources weekly data from NOAA, the UN and national agencies.",
        "Studying EDF Corporate Climate Action Essentials.",
        "Designed La Teteria's logo and a vector logo kit for its social media team.",
      ],
    },
    {
      spot: "The mango tree",
      period: "Always",
      role: "Outside work",
      org: "Photography, sport and the night sky", // TO FILL: what drives you
      points: [
        "Shoots action and sports photography, mostly polo.",
        "Into astrophotography and the night sky.",
        // TO FILL: something people remember you by
      ],
    },
  ],
  works: [
    {
      title: "El Niño Américas",
      description: "Public map of the 2026–27 El Niño's impacts in 17 regions, in 3 languages.",
      detail: "Updated weekly with data from NOAA, the UN and national agencies.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Climate", "Data viz", "3 languages"],
      href: "https://octavio-iz.github.io/El-nino-americas-/",
    },
    {
      title: "Interstellar Object Tracker",
      description: "3D map of the three known interstellar objects, using NASA JPL orbit data.",
      detail: "Shows where each one is today, and how many more the Rubin Observatory may find.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomy", "3D map", "Three.js"],
      href: "https://octavio-iz.github.io/Interstellar-object-tracker/",
    },
    {
      title: "This 3D résumé",
      description: "This site: a scroll-driven 3D résumé set in a solarpunk kiosco house.",
      detail: "Built with React, Three.js and TypeScript, in English and Spanish.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
      href: "",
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
    sound: "Sound",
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
    title: "Octavio Izaurralde · Sustainability and climate data",
    description:
      "Octavio Izaurralde: sustainability, climate data and brand storytelling, told through a 3D kiosco house in Miami.",
  },
};

const es: Copy = {
  profile: {
    name: "Octavio Izaurralde",
    heading: "sobre Octavio",
    title: "Soy Octavio, fundador y diseñador en sustentabilidad, y trabajo donde el clima se encuentra con la narrativa. Me interesa hacer visibles los sistemas invisibles y convertir la sustentabilidad en algo que la gente pueda ver y sobre lo que pueda actuar.",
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
      role: "Fundador, marca y dirección creativa",
      org: "Kiosco · kiosco.us",
      // no link on the kiosco card (Ocee, Dec 21)
      points: [
        "Marca de ropa urbana sustentable: camisetas, gorras, bolsas, láminas y arte.",
        "Defino los criterios de cada colección: material, estampado y empaque.",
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
        "Terminé el Curso 1 de Meta Social Media Marketing.",
        "Herramientas: dinámica de sistemas, Shopify, Obsidian.",
        "Diseño: Adobe Creative Suite, Procreate.",
      ],
    },
    {
      spot: "Techo y huerta",
      period: "2024 – hoy",
      role: "Proyectos de datos climáticos y diseño",
      org: "Proyectos independientes · La Teteria",
      points: [
        "Creé El Niño Américas, un mapa público de El Niño 2026–27 en 17 regiones, en 3 idiomas.",
        "Uso datos semanales de NOAA, la ONU y agencias nacionales.",
        "Cursando EDF Corporate Climate Action Essentials.",
        "Diseñé el logo de La Teteria y un kit vectorial para su equipo de redes.",
      ],
    },
    {
      spot: "El mango",
      period: "Siempre",
      role: "Fuera del trabajo",
      org: "Fotografía, deporte y el cielo nocturno",
      points: [
        "Fotografía de acción y deportes, sobre todo polo.",
        "También astrofotografía y el cielo nocturno.",
      ],
    },
  ],
  works: [
    {
      title: "El Niño Américas",
      description: "Mapa público de los impactos de El Niño 2026–27 en 17 regiones, en 3 idiomas.",
      detail: "Se actualiza cada semana con datos de NOAA, la ONU y agencias nacionales.",
      thumb: "./thumbs/el-nino.webp",
      tags: ["Clima", "Visualización de datos", "3 idiomas"],
      href: "https://octavio-iz.github.io/El-nino-americas-/",
    },
    {
      title: "Rastreador de objetos interestelares",
      description: "Mapa 3D de los tres objetos interestelares conocidos, con datos de órbita de NASA JPL.",
      detail: "Muestra dónde está cada uno hoy y cuántos más podría encontrar el Observatorio Rubin.",
      thumb: "./thumbs/interstellar.webp",
      tags: ["Astronomía", "Mapa 3D", "Three.js"],
      href: "https://octavio-iz.github.io/Interstellar-object-tracker/",
    },
    {
      title: "Este currículum 3D",
      description: "Este sitio: un currículum 3D en una casa-kiosco solarpunk.",
      detail: "Hecho con React, Three.js y TypeScript, en inglés y español.",
      thumb: "./thumbs/resume.webp",
      tags: ["React", "Three.js", "TypeScript"],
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
    credit: "© 2026 Kiosco Studios",
    keepScrolling: "Seguí deslizando",
    open: "Visitar",
    loading: "Cargando la escena 3D",
    scroll: "Deslizá",
  },
  meta: {
    title: "Octavio Izaurralde · Sustentabilidad y datos climáticos",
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
