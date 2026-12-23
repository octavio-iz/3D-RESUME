// Loaded by every project page.

// 1. Keyboard and screen reader help: a "Skip to content" link, and the few
// spoken labels that stayed in English on the Spanish version.
document.addEventListener("DOMContentLoaded", () => {
  const main = document.querySelector("main");
  const skip = document.createElement("a");
  skip.href = "#main";
  skip.className = "skip-link";
  main.id = "main";
  main.tabIndex = -1;
  const css = document.createElement("style");
  css.textContent = ".skip-link{position:absolute;left:12px;top:-80px;z-index:9;padding:12px 18px;border-radius:8px;background:#17181c;color:#fff;font-weight:600}.skip-link:focus{top:12px}main:focus{outline:none}";
  document.head.append(css);
  document.body.prepend(skip);
  skip.addEventListener("click", (e) => {
    e.preventDefault();
    main.focus();
  });
  const ES = { "Project summary": "Resumen del proyecto", "Plate viewer": "Visor de láminas", Previous: "Anterior", Next: "Siguiente" };
  const labelled = [...document.querySelectorAll("[aria-label]")]
    .filter((el) => ES[el.getAttribute("aria-label")])
    .map((el) => [el, el.getAttribute("aria-label")]);
  document.querySelectorAll("#lang button").forEach((b) => b.setAttribute("aria-label", b.dataset.lang === "en" ? "EN, English" : "ES, Español"));
  const speak = () => {
    const es = document.documentElement.lang === "es";
    skip.textContent = es ? "Saltar al contenido" : "Skip to content";
    labelled.forEach(([el, en]) => el.setAttribute("aria-label", es ? ES[en] : en));
  };
  speak();
  new MutationObserver(speak).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
});

// 2. Only when the page is shown in the résumé's pop-up (src/ProjectPopup.tsx
// adds ?popup): hides the page's own top bar and hands Escape and the links
// back to the résumé.
(() => {
  if (window.parent === window || !new URLSearchParams(location.search).has("popup")) return;
  document.documentElement.classList.add("in-popup");
  const css = document.createElement("style");
  css.textContent = ".in-popup header{display:none}";
  document.head.append(css);
  const tell = (popup) => window.parent.postMessage({ popup }, "*");
  document.addEventListener("DOMContentLoaded", () => tell("ready"));
  document.addEventListener("keydown", (e) => {
    // Escape closes an enlarged picture first
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) tell("close");
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const to = { back: "close" }[a.id] || (a.id === "go" ? (a.getAttribute("href").includes("kiosco") ? "kiosco" : "walk") : "");
    if (!to) return;
    e.preventDefault();
    tell(to);
  });
})();
