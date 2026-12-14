/**
 * Application: renders the current route into `root` and renders it again on every
 * hash change. States: loading, error, empty notebook and not found.
 *
 * With the catalogue already loaded, a drawing is rendered in two parts: what comes
 * from the catalogue at once, and what comes from the network when it arrives.
 * "A carregar…" is only seen while there is no catalogue.
 *
 * If the page was hidden for more than 10 minutes, on coming back the catalogue and
 * the stored drawings are discarded and the page is rendered again, as on a reload.
 */

import { findDrawing, type Drawing } from "./catalog.ts";
import { memoCatalog } from "./catalog-loader.ts";
import type { Config } from "./config.ts";
import { memoDrawings } from "./drawing-loader.ts";
import { firstImage, pageImageUrl } from "./embed.ts";
import { createI18n, type I18n, type SimpleKey } from "./lib/i18n.ts";
import type { KeyValueStorage } from "./likes.ts";
import { INDEX_HREF, parseRoute, type Route } from "./router.ts";
import { el } from "./ui/dom.ts";
import { renderDrawingShell } from "./ui/drawing-view.ts";
import { markCurrent, renderHeader } from "./ui/header.ts";
import { loadThumbnails, renderIndex } from "./ui/index-view.ts";
import { imageDecoded, startPageTurn, turnDirection, type PageTurn } from "./ui/page-turn.ts";
import { stickNotes } from "./ui/note-stick.ts";
import { closeViewer, isViewerState } from "./ui/viewer.ts";
import type { FetchFn } from "./xrpc.ts";

export interface AppDeps {
  config: Config;
  fetchFn: FetchFn;
  storage: KeyValueStorage | null;
  /** Clock, for the tests. */
  now?: () => number;
  /** Brings an image into the browser's HTTP cache; replaced in the tests. */
  preloadImage?: (src: string) => void;
  /** The site header, outside `root`; filled once and kept across routes. */
  header?: HTMLElement | null;
}

function preloadWithImage(src: string): void {
  new Image().src = src;
}

/** The app's status messages and the BEM modifier of the `status` block for each one. */
const STATUS_MODIFIER = {
  loading: "loading",
  error: "error",
  empty: "empty",
  notFound: "not-found",
} as const satisfies Partial<Record<SimpleKey, string>>;
type StatusKey = keyof typeof STATUS_MODIFIER;

/** Time hidden after which the page is loaded again on coming back. */
export const BACKGROUND_RELOAD_MS = 10 * 60 * 1000;

export interface App {
  /** Renders the route of the current hash; resolves when it is done. */
  render(): Promise<void>;
  stop(): void;
}

export function startApp(root: HTMLElement, deps: AppDeps, win: Window = window): App {
  const { config, fetchFn, storage } = deps;
  const now = deps.now ?? Date.now;
  const i18n = createI18n(config.lang, config.strings);
  const getCatalog = memoCatalog(config, fetchFn);
  const drawingsMemo = memoDrawings({ config, fetchFn, storage, now });
  const preloadImage = deps.preloadImage ?? preloadWithImage;
  let generation = 0;
  /** The drawing on screen, `null` on the index or a status message: where a page turn starts from. */
  let shownRkey: string | null = null;
  /** The page turn in progress, skipped when a new render starts (page-turn-transition, decision 6). */
  let turn: PageTurn | null = null;
  /** Stops the current page's notes from sticking on (notes-stick-bounce, decision 4). */
  let stopNotes = () => {};
  const header = deps.header ?? null;
  // Before the catalogue loads, so it is there in every status message.
  if (header) renderHeader(header, i18n);

  // A reload while the viewer was open leaves its history entry as the current
  // one; without the viewer it means nothing, so it is cleared (image-viewer, Risks).
  if (isViewerState(win.history?.state)) win.history.replaceState(null, "");

  const message = (key: StatusKey, ...extra: Node[]) =>
    el("p", { class: `status status--${STATUS_MODIFIER[key]}`, role: "status" }, i18n.t(key), ...extra);

  async function render(): Promise<void> {
    // Whatever is shown next, an open viewer belongs to the previous page.
    closeViewer();
    const gen = ++generation;
    turn?.skipTransition();
    turn = null;
    stopNotes();
    const isCurrent = () => gen === generation;
    /** Shows `node`; anything but a drawing (`rkey`) leaves no sheet to turn from. */
    const show = (node: Node, rkey: string | null = null) => {
      if (!isCurrent()) return;
      root.replaceChildren(node);
      shownRkey = rkey;
    };
    const route = parseRoute(win.location.hash);
    if (header) markCurrent(header, route.name === "index");

    let drawings = getCatalog.peek();
    if (!drawings) {
      show(message("loading"));
      const catalog = await getCatalog();
      if (!isCurrent()) return;
      if (catalog.state === "error") return show(message("error"));
      drawings = catalog.drawings;
    }

    if (route.name === "index") return renderIndexPage(drawings, i18n, show, isCurrent);

    if (!drawings.length) return show(message("empty"));
    const rkey = route.name === "drawing" ? route.rkey : drawings[0]!.rkey;
    const neighbours = findDrawing(drawings, rkey);
    if (!neighbours.current) return show(message("notFound", document.createTextNode(" "), el("a", { href: INDEX_HREF }, i18n.t("index"))));

    const view = renderDrawingShell({ drawing: neighbours.current, neighbours, config, i18n, now: now(), win });
    // The browser calls the update after capturing the old page. A prepared
    // drawing is filled by then (below), so the new sheet arrives with its
    // image (page-turn-transition, decision 4). Without a turn it runs at once.
    turn = startPageTurn(win.document, win, turnDirection(drawings, shownRkey, rkey), async () => {
      if (!isCurrent()) return;
      show(view.element, rkey);
      win.scrollTo?.(0, 0);
      await imageDecoded(view.element.querySelector<HTMLImageElement>("img.post__image"));
    });

    const data = await drawingsMemo.load(rkey);
    if (!isCurrent()) return; // another drawing already holds the page
    if (data.state === "error") return view.fail();
    const notes = view.fill(data.post, data.cards);
    // After the page turn, if one is running: its notes are hidden until then.
    if (notes) stopNotes = stickNotes(notes, win, turn?.finished);
    prefetch([neighbours.older, neighbours.newer]);
  }

  /** Prepares the neighbours and their image in the background; failures are ignored (the click will retry). */
  function prefetch(drawings: Array<Drawing | null>) {
    for (const d of drawings) {
      if (!d) continue;
      void drawingsMemo.load(d.rkey).then((data) => {
        if (data.state !== "ok") return;
        // Same URL the page will show: the thumbnail, never the full image.
        const src = pageImageUrl(firstImage(data.post));
        if (src) preloadImage(src);
      });
    }
  }

  async function renderIndexPage(drawings: Drawing[], i18n: I18n, show: (n: Node) => void, isCurrent: () => boolean) {
    if (!drawings.length) return show(message("empty"));
    const view = renderIndex(drawings, i18n, now());
    show(view.element);
    if (isCurrent()) await loadThumbnails(config, fetchFn, view);
  }

  // Back from the background (decision 4): `visibilitychange` in general and
  // `pageshow` with `persisted` for pages restored from the bfcache.
  let hiddenAt: number | null = null;
  const markHidden = () => {
    hiddenAt ??= now(); // if both `pagehide` and `visibilitychange` arrive, the first one counts
  };
  const back = () => {
    if (hiddenAt === null) return; // already handled by the other event
    const away = now() - hiddenAt;
    hiddenAt = null;
    // A clock that goes backwards does not tell how long passed: reload just in case.
    if (away > BACKGROUND_RELOAD_MS || away < 0) {
      getCatalog.reset();
      drawingsMemo.clear();
      void render();
    }
  };
  const doc = win.document;
  const onVisibility = () => (doc.visibilityState === "hidden" ? markHidden() : back());
  const onPageShow = (e: Event) => {
    if ((e as PageTransitionEvent).persisted) back();
  };

  const onHash = () => void render();
  const listeners: Array<[EventTarget, string, (e: Event) => void]> = [
    [win, "hashchange", onHash],
    [win, "pagehide", markHidden],
    [win, "pageshow", onPageShow],
    [doc, "visibilitychange", onVisibility],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn);
  return {
    render,
    stop: () => {
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
    },
  };
}

export type { Route };
