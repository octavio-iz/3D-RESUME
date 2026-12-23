import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "./content";
import { goToStop, popup, SLUGS } from "./scroll";

// Project pages open in a pop-up over the résumé (Ocee's idea, Dec 23). Each
// page keeps its own address: the pop-up shows that same page in a frame, and
// new-tab clicks still open it alone. The browser's back button, Escape,
// Close and a click outside all close it.
export type Project = { slug: string; title: string };

/** "./kiosco/?lang=en" → "kiosco"; other sites → null (they open in a new tab). */
export const projectSlug = (href: string) => /^\.\/([\w-]+)\//.exec(href)?.[1] ?? null;

const HASH = "#works/";
// read before the scroll code tidies the address
const LINKED = location.hash.startsWith(HASH) ? location.hash.slice(HASH.length) : "";

export function useProjectPopup(projects: Project[]) {
  const [slug, setSlug] = useState<string | null>(null);
  const show = useCallback((s: string | null) => {
    popup.open = s !== null;
    setSlug(s);
  }, []);
  const open = useCallback(
    (s: string) => {
      history.pushState({ project: s }, "", HASH + s);
      show(s);
    },
    [show],
  );
  // one project handing over to another takes its place, so one step back
  // still closes the pop-up
  const swap = useCallback(
    (s: string) => {
      history.replaceState({ project: s }, "", HASH + s);
      show(s);
    },
    [show],
  );
  // closing goes back one step, so the back button never reopens it
  const close = useCallback(() => {
    if (popup.open) history.back();
  }, []);
  useEffect(() => {
    const onPop = () => show((history.state as { project?: string } | null)?.project ?? null);
    window.addEventListener("popstate", onPop);
    // a copied address (#works/kiosco) opens that project over the list
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (LINKED) {
      const known = nav?.type !== "reload" && projects.some((p) => p.slug === LINKED);
      history.replaceState(null, "", known ? "#works" : location.pathname + location.search);
      if (known) {
        requestAnimationFrame(() => goToStop(SLUGS.indexOf("works")));
        open(LINKED);
      }
    }
    return () => window.removeEventListener("popstate", onPop);
    // the address is read once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { project: projects.find((p) => p.slug === slug) ?? null, open, swap, close };
}

export default function ProjectPopup({
  project,
  lang,
  labels,
  onClose,
  onOpen,
}: {
  project: Project;
  lang: Lang;
  labels: { close: string; fullPage: string; newTab: string };
  onClose: () => void;
  onOpen: (slug: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(false), [project.slug]);

  useLayoutEffect(() => {
    const d = dialog.current!;
    if (!d.open) d.showModal(); // keeps focus inside and returns it to the row
    closeButton.current?.focus();
    return () => d.close();
  }, []);

  useEffect(() => {
    // messages from public/popup.js, inside the framed page
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const m = e.data as { popup?: string };
      if (m?.popup === "ready") setReady(true);
      if (m?.popup === "close") onClose();
      if (m?.popup === "walk") {
        onClose();
        // once the pop-up's own step back is done
        window.addEventListener("popstate", () => requestAnimationFrame(() => goToStop(0)), { once: true });
      }
      if (m?.popup === "kiosco") onOpen("kiosco");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onClose, onOpen]);

  return (
    <dialog
      ref={dialog}
      className="popup"
      aria-label={project.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="popup-box">
        <div className="popup-bar">
          <a href={`./${project.slug}/?lang=${lang}`} target="_blank" rel="noopener noreferrer">
            {labels.fullPage} <span aria-hidden="true">↗</span>
            <span className="sr-only"> {labels.newTab}</span>
          </a>
          <button type="button" onClick={onClose} ref={closeButton}>
            {labels.close} <span aria-hidden="true">✕</span>
          </button>
        </div>
        <iframe
          key={project.slug}
          ref={frame}
          className={ready ? "ready" : ""}
          title={project.title}
          src={`./${project.slug}/?lang=${lang}&popup`}
          onLoad={() => setReady(true)}
        />
      </div>
    </dialog>
  );
}
