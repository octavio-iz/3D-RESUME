import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { copy, initialLang, saveLang, type Lang, type Work } from "./content";
import { setSceneLang } from "./lang";
import { onSoundChange, toggleSound } from "./audio";
import { goToStop, onActiveIndex, onScrollMove, trackScroll } from "./scroll";
import Grain from "./Grain";
import SunRays from "./SunRays";
import ErrorBoundary from "./ErrorBoundary";

// one project row in the dark sheet: a thumbnail, the title, two lines
// about it, and (when it links) a "Visit" link on the right
function RowBody({ w, open }: { w: Work; open?: string }) {
  return (
    <>
      {w.thumb ? (
        <img className="row-thumb" src={w.thumb} alt="" loading="lazy" decoding="async" width={480} height={300} />
      ) : (
        // no picture yet: a plain tile with the project's name
        <span className="row-thumb row-thumb-empty" aria-hidden="true">{w.title}</span>
      )}
      <div className="row-text">
        <h3>{w.title}</h3>
        <p className="row-line">{w.description}</p>
        <p className="row-line">{w.detail}</p>
        {/* skill pills (Ocee, Dec 21: back under the two lines) */}
        <div className="tags">
          {w.tags.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      {open && (
        <span className="row-link">
          <span className="row-link-label">{open}</span> <span aria-hidden="true">↗</span>
        </span>
      )}
    </>
  );
}

const SceneCanvas = lazy(() => import("./SceneCanvas"));


export default function App() {
  const [ready, setReady] = useState(false);
  // once the 3D has faded in over it, the still isn't needed (frees a
  // full-screen image layer on phones)
  const [posterGone, setPosterGone] = useState(false);
  // no 3D on this device: stop the loading animation
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setPosterGone(true), 2000);
    return () => window.clearTimeout(id);
  }, [ready]);
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const worksRef = useRef<HTMLElement>(null);
  // last stop: the "keep scrolling" fade shows until the visitor scrolls
  // into the projects sheet
  const [sheetIn, setSheetIn] = useState(false);
  useEffect(
    () =>
      onScrollMove(() => {
        const el = scroller.current;
        const w = worksRef.current;
        if (!el || !w) return;
        const inside = el.scrollTop > w.offsetTop + 40;
        setSheetIn((v) => (v === inside ? v : inside));
      }),
    [],
  );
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
  const email = profile.links.find((l) => l.href.startsWith("mailto:"));
  const linkedin = profile.links.find((l) => l.href.includes("linkedin"));
  const github = profile.links.find((l) => l.href.includes("github.com"));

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
      {/* while loading the screen stays dark, then the scene fades in slowly
          (Ocee, Dec 21) */}
      {!posterGone && !failed && <div className={`veil${ready ? " done" : ""}`} aria-hidden="true" />}
      {/* loading: an infinity sign drawn over and over until the 3D is in
          (Ocee, Dec 21) */}
      {!posterGone && !failed && (
        <div className={`loader${ready ? " done" : ""}`} role="status" aria-label={ui.loading}>
          <svg viewBox="0 0 120 60" aria-hidden="true">
            <path className="inf-track" d="M60 30C75 10 105 10 105 30S75 50 60 30 15 10 15 30 45 50 60 30Z" />
            <path className="inf-run" pathLength={100} d="M60 30C75 10 105 10 105 30S75 50 60 30 15 10 15 30 45 50 60 30Z" />
          </svg>
        </div>
      )}
      <div className={`canvas-wrap${ready ? " ready" : ""}`} aria-hidden="true">
        <ErrorBoundary onFail={() => setFailed(true)}>
          <Suspense fallback={null}>
            <SceneCanvas onReady={() => setReady(true)} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <div className="scroller" ref={scroller}>
        <main>
          <section className="panel hero" aria-label={STOP_NAMES[0]}>
            <p className="eyebrow">{profile.location}</p>
            <h1>{profile.heading}</h1>
            <p className="lead">{profile.title}</p>
          </section>

          {resume.map((r, i) => (
            <section className="panel" key={i} aria-label={STOP_NAMES[i + 1]}>
              <article className="card">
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

          {/* Projects (Ocee, Dec 21, after about.senbuzy.com): a dark grey
              sheet that pulls up from the bottom over the last view, the
              projects in rows split by hairlines, the credit at its foot */}
          <section className={`panel works${active === STOP_NAMES.length - 1 ? " rise" : ""}`} aria-label={STOP_NAMES[STOP_NAMES.length - 1]} ref={worksRef}>
            <div className="sheet">
              <h2>{ui.works}</h2>
              <ul className="rows">
                {works.map((w) => (
                  <li key={w.title}>
                    {w.href ? (
                      <a className="row" href={w.href} target="_blank" rel="noopener noreferrer">
                        <RowBody w={w} open={ui.open} />
                        <span className="sr-only"> {ui.newTab}</span>
                      </a>
                    ) : (
                      <div className="row">
                        <RowBody w={w} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <p className="sheet-credit">{ui.credit}</p>
            </div>
          </section>
        </main>
      </div>

      <nav className={`stop-nav${sheetIn ? " away" : ""}`} aria-label={ui.nav}>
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
      {/* the scroll prompt (Ocee, Dec 21): just "Scroll ↓" at the bottom
          centre, on a slight dark gradient, at every stop but the last */}
      {active < STOP_NAMES.length - 1 && (
        <div className="scroll-cue" aria-hidden="true">
          <span>{ui.scroll}</span>
          <span className="cue-arrow">↓</span>
        </div>
      )}
      {active === STOP_NAMES.length - 1 && (
        <div className={`keep-scroll${sheetIn ? " gone" : ""}`} aria-hidden="true">
          <span>{ui.keepScrolling}</span>
          <i className="keep-line" />
        </div>
      )}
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
        {/* icons instead of words (Ocee, Dec 21): LinkedIn, GitHub, mail */}
        {linkedin && (
          <a className="icon-link" href={linkedin.href} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn ${ui.newTab}`} title="LinkedIn">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" /></svg>
          </a>
        )}
        {github && (
          <a className="icon-link" href={github.href} target="_blank" rel="noopener noreferrer" aria-label={`GitHub ${ui.newTab}`} title="GitHub">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3" /></svg>
          </a>
        )}
        {email && (
          <a className="icon-link" href={email.href} aria-label={ui.contact} title={ui.contact}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.75" y="5" width="18.5" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m3.5 6.5 8.5 6.6 8.5-6.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </a>
        )}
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
      </div>
      {/* tells screen-reader users which stop they're on */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`${STOP_NAMES[active]} (${active + 1} / ${STOP_NAMES.length})`}
      </p>
      <SunRays />
      <Grain />
    </>
  );
}
