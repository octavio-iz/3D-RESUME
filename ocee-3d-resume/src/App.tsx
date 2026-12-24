import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { copy, initialLang, saveLang, type Lang, type Work } from "./content";
import { setSceneLang } from "./lang";
import { onSoundChange, toggleSound } from "./audio";
import { goToStop, onActiveIndex, onScrollMove, trackScroll } from "./scroll";
import Grain from "./Grain";
import SunRays from "./SunRays";
import ProjectPopup, { projectSlug, useProjectPopup } from "./ProjectPopup";
import ErrorBoundary from "./ErrorBoundary";

// infinity loader: a figure-eight track (x = -cos t, y = sin 2t) that the
// dots below trace with two transform animations
const INF_PATH = "M15.0 30.0 L15.1 32.0 L15.4 33.9 L15.9 35.7 L16.5 37.5 L17.4 39.1 L18.4 40.6 L19.6 41.9 L21.0 43.0 L22.6 43.9 L24.3 44.5 L26.2 44.9 L28.2 45.0 L30.3 44.9 L32.6 44.5 L35.0 43.9 L37.5 43.0 L40.1 41.9 L42.8 40.6 L45.5 39.1 L48.4 37.5 L51.2 35.7 L54.1 33.9 L57.1 32.0 L60.0 30.0 L62.9 28.0 L65.9 26.1 L68.8 24.3 L71.6 22.5 L74.5 20.9 L77.2 19.4 L79.9 18.1 L82.5 17.0 L85.0 16.1 L87.4 15.5 L89.7 15.1 L91.8 15.0 L93.8 15.1 L95.7 15.5 L97.4 16.1 L99.0 17.0 L100.4 18.1 L101.6 19.4 L102.6 20.9 L103.5 22.5 L104.1 24.3 L104.6 26.1 L104.9 28.0 L105.0 30.0 L104.9 32.0 L104.6 33.9 L104.1 35.7 L103.5 37.5 L102.6 39.1 L101.6 40.6 L100.4 41.9 L99.0 43.0 L97.4 43.9 L95.7 44.5 L93.8 44.9 L91.8 45.0 L89.7 44.9 L87.4 44.5 L85.0 43.9 L82.5 43.0 L79.9 41.9 L77.2 40.6 L74.5 39.1 L71.6 37.5 L68.8 35.7 L65.9 33.9 L62.9 32.0 L60.0 30.0 L57.1 28.0 L54.1 26.1 L51.2 24.3 L48.4 22.5 L45.5 20.9 L42.8 19.4 L40.1 18.1 L37.5 17.0 L35.0 16.1 L32.6 15.5 L30.3 15.1 L28.2 15.0 L26.2 15.1 L24.3 15.5 L22.6 16.1 L21.0 17.0 L19.6 18.1 L18.4 19.4 L17.4 20.9 L16.5 22.5 L15.9 24.3 L15.4 26.1 L15.1 28.0Z";
const INF_DOTS = Array.from({ length: 24 }, (_, k) => k);

// one project row in the dark sheet: a thumbnail, the title, two lines
// about it, and (when it links) a "Visit" link on the right
function RowBody({ w, id, open }: { w: Work; id: number; open?: string }) {
  return (
    <>
      {w.thumb ? (
        <img className="row-thumb" src={w.thumb} alt="" loading="lazy" decoding="async" width={480} height={300} />
      ) : (
        // no picture yet: a plain tile with the project's name
        <span className="row-thumb row-thumb-empty" aria-hidden="true">{w.title}</span>
      )}
      <div className="row-text">
        <h3 id={`p-${id}`}>{w.title}</h3>
        <p className="row-line" id={`d-${id}`}>{w.description}</p>
        <p className="row-line row-detail">{w.detail}</p>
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
  const handleReady = useCallback(() => setReady(true), []);
  const handleFail = useCallback(() => setFailed(true), []);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setPosterGone(true), 1000);
    return () => window.clearTimeout(id);
  }, [ready]);
  // nothing but the loading icon until the 3D is in (Ocee, Dec 22); then the
  // text and buttons fade in with it. If it's still not in after 30 s, the
  // page shows its text anyway, so nobody is stuck on the icon.
  useEffect(() => {
    const c = document.documentElement.classList;
    const show = () => c.remove("loading");
    if (ready || failed) {
      if (ready && c.contains("loading")) c.add("arriving");
      show();
      const id = window.setTimeout(() => c.remove("arriving"), 1000);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(show, 30000);
    return () => window.clearTimeout(id);
  }, [ready, failed]);
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const worksRef = useRef<HTMLElement>(null);
  // pressing Projects (or its dot) opens the sheet in one second; arriving by
  // scrolling keeps the slow two-second rise (Ocee, Dec 23)
  const pressedAt = useRef(-Infinity);
  const [quickRise, setQuickRise] = useState(false);
  const pressStop = (i: number) => {
    pressedAt.current = i === STOP_NAMES.length - 1 ? performance.now() : -Infinity;
    goToStop(i);
  };
  const mainRef = useRef<HTMLElement>(null);
  // last stop: the "keep scrolling" fade shows until the visitor scrolls
  // into the projects sheet
  const [sheetIn, setSheetIn] = useState(false);
  // the very end of the page: only there does "Keep scrolling" go
  const [atEnd, setAtEnd] = useState(false);
  // the sheet has reached the top buttons: put its grey behind them
  const sheetRef = useRef<HTMLDivElement>(null);
  const [underBar, setUnderBar] = useState(false);
  useEffect(
    () =>
      onScrollMove(() => {
        const el = scroller.current;
        const w = worksRef.current;
        if (!el || !w) return;
        const inside = el.scrollTop > w.offsetTop + 40;
        setSheetIn((v) => (v === inside ? v : inside));
        const end = el.scrollTop + el.clientHeight >= el.scrollHeight - 40;
        setAtEnd((v) => (v === end ? v : end));
        const under = !!sheetRef.current && el.scrollTop > sheetRef.current.offsetTop - 64;
        setUnderBar((v) => (v === under ? v : under));
      }),
    [],
  );
  useEffect(() => trackScroll(scroller.current!), []);
  useEffect(
    () =>
      onActiveIndex((i) => {
        setActive(i);
        setQuickRise(performance.now() - pressedAt.current < 6000);
      }),
    [],
  );
  const [lang, setLang] = useState<Lang>(initialLang);
  const { profile, resume, works, ui, meta } = copy[lang];
  const projects = works.flatMap((w) => {
    const slug = projectSlug(w.href);
    return slug ? [{ slug, title: w.title }] : [];
  });
  const { project, open: openProject, swap: swapProject, close: closeProject } = useProjectPopup(projects);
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
    // a copied address opens in the language on screen
    const q = new URLSearchParams(location.search);
    q.set("lang", l);
    history.replaceState(history.state, "", `?${q}${location.hash}`);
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
          <img src="./hero-land.webp" alt="" decoding="async" fetchPriority="low" />
        </picture>
      )}
      {/* while loading the screen stays dark, then the scene fades in
          (Ocee, Dec 21) */}
      {!posterGone && !failed && <div className={`veil${ready ? " done" : ""}`} aria-hidden="true" />}
      {/* loading: an infinity sign drawn over and over until the 3D is in
          (Ocee, Dec 21) */}
      {!posterGone && !failed && (
        <div className={`loader${ready ? " done" : ""}`} role="status" aria-label={ui.loading}>
          <svg viewBox="0 0 120 60" aria-hidden="true">
            <path className="inf-track" d={INF_PATH} />
          </svg>
          {/* the moving light is 24 dots run by transform-only CSS, so it
              keeps going while the 3D scene is being built (Ocee, Dec 22) */}
          <span className="inf-dots" aria-hidden="true">
            {INF_DOTS.map((k) => (
              <span key={k} className="inf-dot" style={{ ["--k" as string]: k }}><i /></span>
            ))}
          </span>
        </div>
      )}
      <div className={`canvas-wrap${ready ? " ready" : ""}`} aria-hidden="true">
        <ErrorBoundary onFail={handleFail}>
          <Suspense fallback={null}>
            <SceneCanvas onReady={handleReady} />
          </Suspense>
        </ErrorBoundary>
      </div>

      {/* keyboard visitors: the first Tab offers a way past the buttons. Hidden
          until focused. It doesn't use a hash, since those name the stops. */}
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus({ preventScroll: true });
        }}
      >
        {ui.skip}
      </a>
      {/* the buttons come before the page in the code, so Tab reaches them
          first; on screen they are pinned to the top either way */}
      {/* quick links for visitors who want the essentials in one click */}
      <nav className="actions" aria-label={ui.quick}>
        <button type="button" onClick={() => pressStop(STOP_NAMES.length - 1)}>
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
            aria-label={l === "en" ? "EN, English" : "ES, Español"}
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
        // named by the words it shows (phones show only the bars)
        aria-label={sound ? ui.soundOn : ui.soundOff}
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
      <div className="hero-wash" aria-hidden="true" />
      <div className="scroller" ref={scroller}>
        <main ref={mainRef} tabIndex={-1}>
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

          {/* Projects (Ocee, Dec 21): a dark grey
              sheet that pulls up from the bottom over the last view, the
              projects in rows split by hairlines, the credit at its foot */}
          <section className={`panel works${active === STOP_NAMES.length - 1 ? (quickRise ? " rise quick" : " rise") : ""}`} aria-label={STOP_NAMES[STOP_NAMES.length - 1]} ref={worksRef}>
            <div className="sheet" ref={sheetRef}>
              <h2>{ui.works}</h2>
              <ul className="rows">
                {works.map((w, i) => (
                  <li key={w.title}>
                    {/* dashboards first, then brand and design (Ocee, Dec 24) */}
                    {w.group && <h3 className="row-group">{w.group}</h3>}
                    {w.href ? (
                      <a
                        className="row"
                        href={w.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        // spoken as its title, with the first line as the description
                        aria-labelledby={projectSlug(w.href) ? `p-${i}` : `p-${i} t-${i}`}
                        aria-describedby={`d-${i}`}
                        onClick={(e) => {
                          // a plain click opens our own pages in the pop-up;
                          // new-tab clicks and other sites go on as usual
                          const slug = projectSlug(w.href);
                          if (!slug || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          openProject(slug);
                        }}
                      >
                        <RowBody w={w} id={i} open={ui.open} />
                        {!projectSlug(w.href) && <span className="sr-only" id={`t-${i}`}> {ui.newTab}</span>}
                      </a>
                    ) : (
                      <div className="row">
                        <RowBody w={w} id={i} />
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

      <nav className={`stop-nav${sheetIn ? " away" : ""}${active === STOP_NAMES.length - 1 ? " last" : ""}`} aria-label={ui.nav}>
        {STOP_NAMES.map((name, i) => (
          <button
            key={i}
            type="button"
            aria-label={ui.goTo(name)}
            aria-current={active === i ? "step" : undefined}
            data-label={name}
            onClick={() => pressStop(i)}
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
        <div className={`keep-scroll${sheetIn ? " reading" : ""}${atEnd ? " gone" : ""}`} aria-hidden="true">
          <span>{ui.keepScrolling}</span>
          <i className="keep-line" />
        </div>
      )}
      {project && (
        <ProjectPopup
          project={project}
          lang={lang}
          labels={{ close: ui.close, fullPage: ui.fullPage, newTab: ui.newTab }}
          onClose={closeProject}
          onOpen={swapProject}
        />
      )}
      <div className={`top-shade${underBar ? " on" : ""}`} aria-hidden="true" />
      {/* tells screen-reader users which stop they're on */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`${STOP_NAMES[active]} (${active + 1} / ${STOP_NAMES.length})`}
      </p>
      <SunRays />
      <Grain />
    </>
  );
}
