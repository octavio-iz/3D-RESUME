import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { copy, initialLang, saveLang, type Lang, type Work } from "./content";
import { setSceneLang } from "./lang";
import { onSoundChange, toggleSound } from "./audio";
import { goToStop, onActiveIndex, trackScroll } from "./scroll";
import { motionPaused, onMotionChange, setMotionPaused } from "./motion";
import Grain from "./Grain";
import SunRays from "./SunRays";
import ErrorBoundary from "./ErrorBoundary";

function WorkBody({ w }: { w: Work }) {
  return (
    <>
      <h3>{w.title}</h3>
      <p>{w.description}</p>
      <div className="tags">
        {w.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </>
  );
}

const SceneCanvas = lazy(() => import("./SceneCanvas"));


export default function App() {
  const [ready, setReady] = useState(false);
  // once the 3D has faded in over it, the still isn't needed (frees a
  // full-screen image layer on phones)
  const [posterGone, setPosterGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setPosterGone(true), 900);
    return () => window.clearTimeout(id);
  }, [ready]);
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => trackScroll(scroller.current!), []);
  useEffect(() => onActiveIndex(setActive), []);
  const [lang, setLang] = useState<Lang>(initialLang);
  const { profile, resume, works, ui, meta } = copy[lang];
  const STOP_NAMES = [ui.intro, ...resume.map((r) => r.spot), ui.works];
  useEffect(() => {
    document.documentElement.lang = lang;
    setSceneLang(lang);
    document.title = meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta.description);
  }, [lang, meta]);
  const pickLang = (l: Lang) => {
    setLang(l);
    saveLang(l);
  };
  const [sound, setSoundOn] = useState(false);
  // sound is opt-in: it only starts from the Sound button
  useEffect(() => onSoundChange(setSoundOn), []);
  // motion can be paused by anyone, not only visitors who set reduced motion
  const [still, setStill] = useState(motionPaused);
  useEffect(() => onMotionChange(setStill), []);
  const email = profile.links.find((l) => l.href.startsWith("mailto:"));
  const linkedin = profile.links.find((l) => l.href.includes("linkedin"));

  return (
    <>
      {/* A still of the opening view: shows instantly while the 3D loads, and
          stays as the backdrop if WebGL isn't available. */}
      {!posterGone && (
        <picture className="poster" aria-hidden="true">
          <source media="(orientation: portrait)" srcSet="./hero-port.webp" />
          <img src="./hero-land.webp" alt="" decoding="async" fetchPriority="high" />
        </picture>
      )}
      <div className={`canvas-wrap${ready ? " ready" : ""}`} aria-hidden="true">
        <ErrorBoundary>
          <Suspense fallback={null}>
            <SceneCanvas onReady={() => setReady(true)} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <div className="scroller" ref={scroller}>
        <main>
          <section className="panel hero" aria-label={STOP_NAMES[0]}>
            <p className="eyebrow">{profile.location}</p>
            <h1>{profile.name}</h1>
            <p className="lead">{profile.title}</p>
            <p className="hint">{profile.hint} ↓</p>
          </section>

          {resume.map((r, i) => (
            <section className="panel" key={i} aria-label={STOP_NAMES[i + 1]}>
              <article className="card">
                <p className="eyebrow">
                  {r.spot} · {r.period}
                </p>
                <h2>{r.role}</h2>
                <p className="org">
                  {r.orgHref ? (
                    <a href={r.orgHref} target="_blank" rel="noopener noreferrer">
                      {r.org} <span aria-hidden="true">↗</span>
                      <span className="sr-only"> {ui.newTab}</span>
                    </a>
                  ) : (
                    r.org
                  )}
                </p>
                <ul>
                  {r.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </article>
            </section>
          ))}

          <section className="panel works" aria-label={STOP_NAMES[STOP_NAMES.length - 1]}>
            <h2>{ui.works}</h2>
            <div className="grid">
              {works.map((w) => (
                w.href ? (
                  <a className="card work" href={w.href} key={w.title} target="_blank" rel="noopener noreferrer">
                    <WorkBody w={w} />
                    <span className="sr-only"> {ui.newTab}</span>
                  </a>
                ) : (
                  <div className="card work" key={w.title}>
                    <WorkBody w={w} />
                  </div>
                )
              ))}
            </div>
            <footer>
              <p className="credit">
                {ui.credit}
              </p>
            </footer>
          </section>
        </main>
      </div>

      <nav className="stop-nav" aria-label={ui.nav}>
        {STOP_NAMES.map((name, i) => (
          <button
            key={i}
            type="button"
            aria-label={ui.goTo(name)}
            aria-current={active === i ? "step" : undefined}
            data-label={name}
            onClick={() => goToStop(i)}
          />
        ))}
      </nav>
      {/* quick links for visitors who want the essentials in one click */}
      <nav className="actions" aria-label={ui.quick}>
        <button type="button" onClick={() => goToStop(STOP_NAMES.length - 1)}>
          {ui.works}
        </button>
        {profile.resumeHref && (
          <a href={profile.resumeHref} target="_blank" rel="noopener noreferrer">
            {ui.resume}
            <span className="sr-only"> {ui.newTab}</span>
          </a>
        )}
        {linkedin && (
          <a href={linkedin.href} target="_blank" rel="noopener noreferrer">
            LinkedIn <span aria-hidden="true">↗</span>
            <span className="sr-only"> {ui.newTab}</span>
          </a>
        )}
        {email && <a href={email.href}>{ui.contact}</a>}
      </nav>
      <div className="topbar">
      <div className="lang" role="group" aria-label={ui.langLabel}>
        {(["en", "es"] as const).map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={lang === l}
            aria-label={l === "en" ? "English" : "Español"}
            onClick={(e) => {
              e.stopPropagation();
              pickLang(l);
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`sound${sound ? " on" : ""}`}
        aria-pressed={sound}
        aria-label={ui.sound}
        onClick={(e) => {
          e.stopPropagation();
          toggleSound();
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="label">{sound ? ui.soundOn : ui.soundOff}</span>
      </button>
      <button
        type="button"
        className={`motion${still ? "" : " on"}`}
        aria-pressed={still}
        aria-label={ui.motion}
        title={still ? ui.motionOff : ui.motionOn}
        onClick={(e) => {
          e.stopPropagation();
          setMotionPaused(!still);
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="icon" aria-hidden="true">{still ? "▶" : "❚❚"}</span>
        <span className="label">{still ? ui.motionOff : ui.motionOn}</span>
      </button>
      </div>
      {/* get in touch: a small pill that stays bottom right while you scroll */}
      {email && (
        <a className="contact-fab" href={email.href}>
          <span aria-hidden="true">✉</span> {ui.contact}
        </a>
      )}
      {/* tells screen-reader users which stop they're on */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`${STOP_NAMES[active]} (${active + 1} / ${STOP_NAMES.length})`}
      </p>
      <SunRays />
      <Grain />
    </>
  );
}
