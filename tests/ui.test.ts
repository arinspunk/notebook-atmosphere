// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";

window.scrollTo = () => {}; // jsdom does not implement it
import { startApp } from "../src/app.ts";
import { buildCatalog, findDrawing, type Drawing } from "../src/catalog.ts";
import type { Config } from "../src/config.ts";
import { loadDrawing } from "../src/drawing-loader.ts";
import { createI18n } from "../src/lib/i18n.ts";
import type { PostRecord, PostView, RepoRecord } from "../src/lib/types.ts";
import { parseRoute } from "../src/router.ts";
import { renderDrawing, renderDrawingShell, renderReply } from "../src/ui/drawing-view.ts";
import { renderTime } from "../src/ui/dom.ts";
import indexHtml from "../index.html?raw";
import { loadThumbnails, renderIndex } from "../src/ui/index-view.ts";
import drawingBsky from "./fixtures/drawing-thread-bsky.json";
import drawingPosts from "./fixtures/drawing-posts-bsky.json";
import pdsLikes from "./fixtures/pds-likes.json";
import pdsPosts from "./fixtures/pds-posts.json";
import pdsThreadgate from "./fixtures/pds-threadgate.json";
import { json, mockFetch } from "./helpers.ts";
import type { FetchFn } from "../src/xrpc.ts";
import { closeViewer, isViewerState } from "../src/ui/viewer.ts";
import { fakeImages, installDialogShim, nextPopState } from "./dialog-shim.ts";
import { fakeMatchMedia, fakeViewTransitions } from "./view-transitions.ts";
import { fakeIntersectionObservers } from "./intersection-observer.ts";
import { swipe } from "./touch.ts";

installDialogShim();

const DID = "did:plc:t3q3ylsnsser3o74xz42sdqk";
const CONFIG: Config = {
  did: DID,
  pdsUrl: "https://pds.example",
  appviewUrl: "https://appview.example",
  lang: "gl",
  nombres: [
    { tag: "naia", nombre: "Naia" },
    { tag: "leon", nombre: "León" },
  ],
};
const i18n = createI18n("gl");
const NOW = Date.parse("2026-11-18T23:00:00Z");
const catalog = buildCatalog((pdsPosts as { records: RepoRecord<PostRecord>[] }).records, CONFIG.nombres);
const NAIA = catalog.find((d) => d.rkey === "3n2hlsmfo5k2w")!;
const rootPost = (): PostView => structuredClone((drawingBsky as { thread: { post: PostView } }).thread.post);

/** A fake server with the real fixtures. */
function server(over: { catalog?: () => Response; thread?: () => Response } = {}) {
  return mockFetch((url) => {
    if (url.origin === "https://pds.example") {
      if (url.pathname.endsWith("getRecord")) return json(pdsThreadgate);
      const c = url.searchParams.get("collection");
      if (url.searchParams.get("cursor")) return json({ records: [] });
      if (c === "app.bsky.feed.post") return over.catalog?.() ?? json(pdsPosts);
      return json(pdsLikes);
    }
    if (url.pathname.endsWith("getPostThread")) {
      if (over.thread) return over.thread();
      const u = url.searchParams.get("uri");
      const t = structuredClone((drawingBsky as { thread: { post: PostView; replies: unknown[] } }).thread);
      if (u !== t.post.uri) {
        // Another drawing: the same thread with the URI changed and no replies.
        t.post.uri = u!;
        t.replies = [];
      }
      return json({ thread: t });
    }
    if (url.pathname.endsWith("getPosts")) return json(drawingPosts);
    return json({ error: "x" }, 400);
  });
}

describe("parseRoute", () => {
  test("routes", () => {
    expect(parseRoute("")).toEqual({ name: "home" });
    expect(parseRoute("#/")).toEqual({ name: "home" });
    expect(parseRoute("#/d/3n2hlsmfo5k2w")).toEqual({ name: "drawing", rkey: "3n2hlsmfo5k2w" });
    expect(parseRoute("#/indice")).toEqual({ name: "index" });
    expect(parseRoute("#/indice/")).toEqual({ name: "index" });
    expect(parseRoute("#/outra")).toEqual({ name: "home" });
    expect(parseRoute("#/d/a%2Fb")).toEqual({ name: "drawing", rkey: "" });
  });
});

describe("startApp (6.1)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    location.hash = "";
  });
  async function open(hash: string, fetchFn = server().fn) {
    location.hash = hash;
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn, storage: null, now: () => NOW });
    stop = app.stop;
    const done = app.render();
    const loading = root.textContent;
    await done;
    return { root, loading, app };
  }

  test("home: the newest drawing, with a loading state first", async () => {
    const { root, loading } = await open("#/");
    expect(loading).toBe("A carregar…");
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("León");
  });

  test("#/d/<rkey>: that drawing (reloading keeps the drawing)", async () => {
    for (let i = 0; i < 2; i++) {
      const { root } = await open("#/d/3n2hlsmfo5k2w");
      expect(root.querySelector(".post__byline strong")?.textContent).toBe("Naia");
      expect(root.querySelectorAll(".replies__thread")).toHaveLength(1);
    }
  });

  test("#/indice: every drawing", async () => {
    const { root } = await open("#/indice");
    expect([...root.querySelectorAll("li strong")].map((e) => e.textContent)).toEqual(["León", "Naia"]);
  });

  test("drawing not found, with a link to the index", async () => {
    const { root } = await open("#/d/3mwso7oovnp2u"); // exists but is not a drawing
    expect(root.textContent).toContain("Este desenho não existe.");
    expect(root.querySelector("a")?.getAttribute("href")).toBe("#/indice");
  });

  test("error loading the catalogue", async () => {
    const { root } = await open("#/", server({ catalog: () => json({ error: "x" }, 500) }).fn);
    expect(root.textContent).toBe("Não foi possível carregar o caderno.");
  });

  test("error loading the thread", async () => {
    const { root } = await open("#/", server({ thread: () => json({ error: "x" }, 500) }).fn);
    expect(root.textContent).toContain("Não foi possível carregar este desenho.");
  });

  test("empty notebook", async () => {
    const { root } = await open("#/", server({ catalog: () => json({ records: [] }) }).fn);
    expect(root.textContent).toBe("O caderno ainda está vazio.");
  });

  test("navigating with the hash", async () => {
    const { root, app } = await open("#/");
    root.querySelector<HTMLAnchorElement>("a[rel=next]")!.click(); // book order: next is the older one
    location.hash = "#/d/3n2hlsmfo5k2w";
    await app.render();
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("Naia");
  });
});

/** `server()` whose threads wait for `release(rkey)` while `slow` is on. */
function slowServer(over: Parameters<typeof server>[0] = {}) {
  const base = server(over);
  const gates = new Map<string, Array<() => void>>();
  const state = { slow: false, only: null as string | null, fail: new Set<string>() };
  const calls: Array<{ url: URL }> = [];
  const fn: FetchFn = async (input, init) => {
    const url = new URL(input);
    calls.push({ url });
    const rkey = url.searchParams.get("uri")?.split("/").pop() ?? "";
    if (url.pathname.endsWith("getPostThread") && state.fail.has(rkey)) return json({ error: "x" }, 500);
    if (state.slow && url.pathname.endsWith("getPostThread") && (!state.only || state.only === rkey)) {
      await new Promise<void>((r) => gates.set(rkey, [...(gates.get(rkey) ?? []), r]));
    }
    return base.fn(input, init);
  };
  const release = async (rkey: string) => {
    await vi.waitFor(() => expect(gates.has(rkey)).toBe(true));
    gates.get(rkey)!.forEach((r) => r());
    gates.delete(rkey);
  };
  return { fn, calls, state, release };
}

/**
 * A fake window: `go` changes the hash and tells the app at once (without jsdom's asynchronous `hashchange`).
 * With `turns`, its document has a fake `startViewTransition` and a `<html>` (page-turn-transition).
 */
function fakeWindow(
  hash = "#/",
  { turns, reducedMotion = false, observers }: { turns?: ReturnType<typeof fakeViewTransitions>; reducedMotion?: boolean; observers?: ReturnType<typeof fakeIntersectionObservers> } = {},
) {
  const doc = Object.assign(
    new EventTarget(),
    { visibilityState: "visible" as DocumentVisibilityState },
    turns ? { documentElement: document.createElement("html"), startViewTransition: turns.startViewTransition } : {},
  );
  const win = Object.assign(
    new EventTarget(),
    { location: { hash }, document: doc, scrollTo: () => {}, matchMedia: fakeMatchMedia(reducedMotion) },
    observers ? { IntersectionObserver: observers.IntersectionObserver } : {},
  );
  return {
    win: win as unknown as Window,
    doc,
    go(next: string) {
      win.location.hash = next;
      win.dispatchEvent(new Event("hashchange"));
    },
  };
}

const LEON = "3n2hlw4u4k22y";

describe("navigating between drawings (1.2)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());
  async function start(fetchFn: FetchFn) {
    const w = fakeWindow("#/indice"); // nothing is preloaded from the index
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn, storage: null, now: () => NOW }, w.win);
    stop = app.stop;
    await app.render();
    return { root, go: w.go };
  }

  test("the catalogue part appears at once, without A carregar…, and the network part later", async () => {
    const srv = slowServer();
    const { root, go } = await start(srv.fn);
    srv.state.slow = true;
    go(`#/d/${NAIA.rkey}`);
    expect(root.textContent).not.toContain("A carregar…");
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("Naia");
    expect(root.querySelector(".post__text")?.textContent).toBe("Prova de desenho");
    expect((root.querySelector("figure.post__media") as HTMLElement).style.aspectRatio).toBe("1840 / 1380"); // the record's proportion (image-viewer 4.3)
    expect(root.querySelector("figure img")).toBeNull();
    expect(root.querySelector(".replies__thread")).toBeNull();
    await srv.release(NAIA.rkey);
    await vi.waitFor(() => expect(root.querySelectorAll(".replies__thread")).toHaveLength(1));
    expect(root.querySelector("figure img")).not.toBeNull();
  });

  test("two changes in a row: only the last drawing is filled in", async () => {
    const srv = slowServer();
    const { root, go } = await start(srv.fn);
    srv.state.slow = true;
    go(`#/d/${NAIA.rkey}`);
    const naia = root.firstElementChild!;
    go(`#/d/${LEON}`);
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("León");
    await srv.release(LEON);
    await vi.waitFor(() => expect(root.querySelector("figure img")).not.toBeNull());
    await srv.release(NAIA.rkey); // the late fill of the first one
    await new Promise((r) => setTimeout(r, 20));
    expect(naia.querySelector("img")).toBeNull();
    expect(naia.querySelector(".replies__thread")).toBeNull();
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("León");
    expect(root.querySelectorAll("figure")).toHaveLength(1);
    expect(root.querySelector(".replies__thread")).toBeNull(); // León's thread has no replies
  });

  test("with the thread failing, the text and the arrows stay", async () => {
    let fail = false;
    const base = server();
    const fn: FetchFn = (input, init) =>
      fail && new URL(input).pathname.endsWith("getPostThread") ? Promise.resolve(json({ error: "x" }, 500)) : base.fn(input, init);
    const { root, go } = await start(fn);
    fail = true;
    go(`#/d/${NAIA.rkey}`);
    await vi.waitFor(() => expect(root.textContent).toContain("Não foi possível carregar este desenho."));
    expect(root.querySelector(".post__byline strong")?.textContent).toBe("Naia");
    expect(root.querySelector("nav a[rel=prev]")).not.toBeNull(); // Naia is the oldest
  });
});

const VELLO = "3n2aaaaaaaaaa";
/** A catalogue with a third drawing, older than Naia: Naia is in the middle. */
const threeDrawings = () => {
  const posts = structuredClone(pdsPosts) as { records: RepoRecord<PostRecord>[] };
  const naia = posts.records.find((r) => r.uri.endsWith(NAIA.rkey))!;
  posts.records.push({ ...structuredClone(naia), uri: naia.uri.replace(NAIA.rkey, VELLO), value: { ...naia.value, createdAt: "2026-01-01T00:00:00Z" } });
  return json(posts);
};

describe("preloading neighbours (2.2)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  async function start(hash: string) {
    const srv = slowServer({ catalog: threeDrawings });
    const clock = { t: NOW };
    const preloaded: string[] = [];
    const w = fakeWindow(hash);
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn: srv.fn, storage: null, now: () => clock.t, preloadImage: (src) => preloaded.push(src) }, w.win);
    stop = app.stop;
    const threads = (rkey: string) => srv.calls.filter((c) => c.url.pathname.endsWith("getPostThread") && c.url.searchParams.get("uri")?.endsWith(rkey)).length;
    const settle = () => new Promise((r) => setTimeout(r, 10));
    return { srv, clock, preloaded, root, go: w.go, render: app.render, threads, settle };
  }

  test("after rendering a drawing in the middle, its two neighbours and their image are fetched", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.render();
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(2));
    expect([t.threads(LEON), t.threads(VELLO)]).toEqual([1, 1]);
    expect(t.preloaded[0]).toMatch(/^https:\/\/cdn\.bsky\.app\//);
    // image-viewer 1.1: only thumbnails are prefetched, never the full image.
    for (const src of t.preloaded) expect(src).toMatch(/\/img\/feed_thumbnail\//);
  });

  test("navigating to a prepared neighbour renders it complete with no new requests", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.render();
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(2));
    const n = t.srv.calls.length;
    t.go(`#/d/${VELLO}`);
    await t.settle();
    expect(t.root.querySelector("figure img")).not.toBeNull();
    expect(t.root.textContent).not.toContain("A carregar…");
    expect(t.srv.calls.length).toBe(n); // Vello and its neighbour Naia were already prepared
  });

  test("nothing is preloaded from the index", async () => {
    const t = await start("#/indice");
    await t.render();
    await t.settle();
    expect(t.srv.calls.filter((c) => c.url.pathname.endsWith("getPostThread"))).toHaveLength(0);
  });

  test("a click in the middle of the preload reuses the load in progress", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    t.srv.state.slow = true;
    t.srv.state.only = LEON;
    await t.render();
    await vi.waitFor(() => expect(t.threads(LEON)).toBe(1));
    t.go(`#/d/${LEON}`);
    expect(t.root.querySelector(".post__byline strong")?.textContent).toBe("León");
    await t.srv.release(LEON);
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    expect(t.threads(LEON)).toBe(1);
  });

  test("a preload failure shows nothing and the click fetches again", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    t.srv.state.fail.add(LEON);
    await t.render();
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(1)); // only Vello's
    await t.settle();
    expect(t.threads(LEON)).toBe(1);
    expect(t.root.textContent).not.toContain("Não foi possível");
    expect(t.root.querySelectorAll(".replies__thread")).toHaveLength(1); // Naia sigue intacta
    t.srv.state.fail.clear();
    t.go(`#/d/${LEON}`);
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    expect(t.threads(LEON)).toBe(2);
  });

  test("with the clock at +2 min, the click fetches again", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.render();
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(2));
    t.clock.t += 2 * 60_000;
    t.go(`#/d/${LEON}`);
    expect(t.root.querySelector("figure img")).toBeNull(); // waits for the network
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    expect(t.threads(LEON)).toBe(2);
  });
});

describe("back from the background (3.1)", () => {
  const replyUri = (drawingBsky as { thread: { replies: { post: { uri: string; record: { text: string } } }[] } }).thread.replies.find(
    (r) => r.post.record.text === "chulo!",
  )!.post.uri;
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  async function start() {
    const srv = slowServer();
    const state = { hide: false };
    const fn: FetchFn = (input, init) => {
      const url = new URL(input);
      if (state.hide && url.pathname.endsWith("getRecord")) {
        const gate = structuredClone(pdsThreadgate) as { value: { hiddenReplies: string[] } };
        gate.value.hiddenReplies.push(replyUri);
        return Promise.resolve(json(gate));
      }
      return srv.fn(input, init);
    };
    const clock = { t: NOW };
    const w = fakeWindow(`#/d/${NAIA.rkey}`);
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn: fn, storage: null, now: () => clock.t, preloadImage: () => {} }, w.win);
    stop = app.stop;
    await app.render();
    await new Promise((r) => setTimeout(r, 10)); // the preload ends
    const count = (pred: (u: URL) => boolean) => srv.calls.filter((c) => pred(c.url)).length;
    const catalogCalls = () => count((u) => u.searchParams.get("collection") === "app.bsky.feed.post" && !u.searchParams.has("cursor"));
    const threadCalls = () => count((u) => u.pathname.endsWith("getPostThread") && u.searchParams.get("uri")!.endsWith(NAIA.rkey));
    const visibility = (v: DocumentVisibilityState) => {
      w.doc.visibilityState = v;
      w.doc.dispatchEvent(new Event("visibilitychange"));
    };
    const pageEvent = (type: string, persisted: boolean) => w.win.dispatchEvent(Object.assign(new Event(type), { persisted }));
    return { srv, state, clock, root, visibility, pageEvent, calls: () => srv.calls.length, catalogCalls, threadCalls };
  }

  test("hidden for 11 min and back: the catalogue and the drawing are fetched again, and the hidden reply is not shown", async () => {
    const t = await start();
    expect(t.root.querySelectorAll(".replies__thread")).toHaveLength(1);
    expect([t.catalogCalls(), t.threadCalls()]).toEqual([1, 1]);
    t.visibility("hidden");
    t.state.hide = true; // meanwhile the notebook hides the reply
    t.clock.t += 11 * 60_000;
    t.visibility("visible");
    expect(t.root.textContent).toBe("A carregar…");
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    expect([t.catalogCalls(), t.threadCalls()]).toEqual([2, 2]);
    expect(t.root.querySelector(".replies__thread")).toBeNull();
    expect(t.root.textContent).not.toContain("chulo!");
  });

  test("hidden for 2 min and back: no requests", async () => {
    const t = await start();
    const n = t.calls();
    t.visibility("hidden");
    t.clock.t += 2 * 60_000;
    t.visibility("visible");
    await new Promise((r) => setTimeout(r, 10));
    expect(t.calls()).toBe(n);
    expect(t.root.querySelectorAll(".replies__thread")).toHaveLength(1);
  });

  test("pageshow with persisted after 11 min does the same", async () => {
    const t = await start();
    t.pageEvent("pagehide", true);
    t.clock.t += 11 * 60_000;
    t.pageEvent("pageshow", true);
    expect(t.root.textContent).toBe("A carregar…");
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    expect([t.catalogCalls(), t.threadCalls()]).toEqual([2, 2]);
  });

  test("pageshow without persisted does not reload", async () => {
    const t = await start();
    const n = t.calls();
    t.pageEvent("pagehide", false);
    t.clock.t += 11 * 60_000;
    t.pageEvent("pageshow", false);
    await new Promise((r) => setTimeout(r, 10));
    expect(t.calls()).toBe(n);
  });

  test("if both events arrive, it loads only once", async () => {
    const t = await start();
    t.pageEvent("pagehide", true);
    t.visibility("hidden");
    t.clock.t += 11 * 60_000;
    t.pageEvent("pageshow", true);
    t.visibility("visible");
    await vi.waitFor(() => expect(t.root.querySelector("figure img")).not.toBeNull());
    await new Promise((r) => setTimeout(r, 10));
    expect([t.catalogCalls(), t.threadCalls()]).toEqual([2, 2]);
  });
});

describe("page turn between drawings (page-turn-transition 2.2)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  /** Which of the three drawings is on the page, from its arrows (Vello has Naia's name). */
  const onPage = (root: Element) => {
    if (!root.querySelector(".post")) return null;
    if (!root.querySelector("a[rel=prev]")) return LEON;
    if (!root.querySelector("a[rel=next]")) return VELLO;
    return NAIA.rkey;
  };

  async function start(hash: string, { reducedMotion = false, slowRkey }: { reducedMotion?: boolean; slowRkey?: string } = {}) {
    const srv = slowServer({ catalog: threeDrawings });
    if (slowRkey) Object.assign(srv.state, { slow: true, only: slowRkey });
    const root = document.createElement("main");
    const turns = fakeViewTransitions({ autoFinish: true, probe: () => ({ page: root.firstElementChild, image: !!root.querySelector(".post__image") }) });
    const clock = { t: NOW };
    const preloaded: string[] = [];
    const w = fakeWindow(hash, { turns, reducedMotion });
    const app = startApp(root, { config: CONFIG, fetchFn: srv.fn, storage: null, now: () => clock.t, preloadImage: (src) => preloaded.push(src) }, w.win);
    stop = app.stop;
    await app.render();
    const html = (w.doc as unknown as Document).documentElement;
    const settle = () => new Promise((r) => setTimeout(r, 10));
    /** Goes to `next` and waits for its turn's update, if there is one. */
    const go = async (next: string) => {
      const n = turns.started.length;
      w.go(next);
      if (turns.started.length > n) await turns.started.at(-1)!.updateDone;
      await settle();
    };
    const visibility = (v: DocumentVisibilityState) => {
      w.doc.visibilityState = v;
      w.doc.dispatchEvent(new Event("visibilitychange"));
    };
    return { srv, root, turns, html, clock, preloaded, go, goNow: w.go, settle, visibility };
  }

  test("to older and newer drawings, by catalogue order: arrows, back action and the home", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    expect(t.turns.started).toHaveLength(0); // first page
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(2));
    await t.go(`#/d/${VELLO}`); // "Seguinte"
    await t.go(`#/d/${NAIA.rkey}`); // the browser's back action
    await t.go(`#/d/${VELLO}`);
    await t.go("#/"); // the home, two drawings newer
    expect(t.turns.started.map((x) => x.directionAtUpdate)).toEqual(["older", "newer", "older", "newer"]);
    expect(onPage(t.root)).toBe(LEON);
    expect(t.html.dataset.pageTurn).toBeUndefined(); // cleared once finished
  });

  test("neighbour prepared: the new sheet already has its image, and its neighbours are prepared afterwards", async () => {
    const t = await start("#/");
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(1)); // Naia, Leon's only neighbour
    await t.go(`#/d/${NAIA.rkey}`);
    const [turn] = t.turns.started;
    expect(turn!.probed).toEqual({ page: t.root.firstElementChild, image: true });
    expect(onPage(t.root)).toBe(NAIA.rkey);
    await vi.waitFor(() => expect(t.preloaded).toHaveLength(3)); // + Leon and Vello
  });

  test("neighbour not ready: the turn shows the shell without waiting, and the image comes later", async () => {
    const t = await start("#/", { slowRkey: NAIA.rkey });
    await t.go(`#/d/${NAIA.rkey}`);
    const [turn] = t.turns.started;
    expect(turn!.probed).toEqual({ page: t.root.firstElementChild, image: false });
    expect(onPage(t.root)).toBe(NAIA.rkey);
    expect(t.root.querySelector(".post__text")?.textContent).toBe("Prova de desenho");
    await t.srv.release(NAIA.rkey);
    await vi.waitFor(() => expect(t.root.querySelector(".post__image")).not.toBeNull());
  });

  test("no turn from the index, or with reduced motion", async () => {
    const fromIndex = await start("#/indice");
    await fromIndex.go(`#/d/${NAIA.rkey}`);
    expect(onPage(fromIndex.root)).toBe(NAIA.rkey);
    expect(fromIndex.turns.started).toHaveLength(0);
    stop?.();

    const reduced = await start(`#/d/${NAIA.rkey}`, { reducedMotion: true });
    await reduced.go(`#/d/${VELLO}`);
    expect(onPage(reduced.root)).toBe(VELLO);
    expect(reduced.turns.started).toHaveLength(0);
    expect(reduced.html.dataset.pageTurn).toBeUndefined();
  });

  test("no turn between a drawing and a status message, either way", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.go("#/d/3n2zzzzzzzzzz"); // not in the catalogue
    expect(t.root.textContent).toContain("Este desenho não existe.");
    await t.go(`#/d/${VELLO}`);
    expect(onPage(t.root)).toBe(VELLO);
    expect(t.turns.started).toHaveLength(0);
  });

  test("back twice during a turn: the first is skipped, its stale update shows nothing, and the page ends on the last hash", async () => {
    const t = await start("#/");
    await t.go(`#/d/${NAIA.rkey}`);
    await t.go(`#/d/${VELLO}`);
    const vello = t.root.firstElementChild;
    const n = t.turns.started.length;
    t.goNow(`#/d/${NAIA.rkey}`);
    t.goNow("#/");
    const [first, second] = t.turns.started.slice(n);
    expect(first!.skipped).toBe(true);
    await first!.updateDone;
    expect((first!.probed as { page: Element }).page).toBe(vello); // the stale update showed nothing
    await second!.updateDone;
    await t.settle();
    expect(second!.directionAtUpdate).toBe("newer");
    expect(onPage(t.root)).toBe(LEON);
    expect(t.html.dataset.pageTurn).toBeUndefined();
  });

  test("after the background reload, the same drawing comes back without a turn", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.settle();
    t.visibility("hidden");
    t.clock.t += 11 * 60_000;
    t.visibility("visible");
    expect(t.root.textContent).toBe("A carregar…");
    await vi.waitFor(() => expect(t.root.querySelector(".post__image")).not.toBeNull());
    expect(onPage(t.root)).toBe(NAIA.rkey);
    expect(t.turns.started).toHaveLength(0);
  });
});

describe("notes stick on (notes-stick-bounce 1.2)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => stop?.());

  async function start(hash: string, { turns }: { turns?: ReturnType<typeof fakeViewTransitions> } = {}) {
    const observers = fakeIntersectionObservers();
    const w = fakeWindow(hash, { turns, observers });
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn: server().fn, storage: null, now: () => NOW, preloadImage: () => {} }, w.win);
    stop = app.stop;
    await app.render();
    const settle = () => new Promise((r) => setTimeout(r, 10));
    const replies = () => root.querySelector<HTMLElement>(".replies");
    return { root, observers, go: w.go, settle, replies };
  }

  test("after loading, the notes are armed and stick on when they come into view", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.settle();
    expect(t.replies()!.classList.contains("replies--sticking")).toBe(true);
    const threads = [...t.root.querySelectorAll(".replies__thread")];
    expect(threads.length).toBeGreaterThan(0);
    const [observer] = t.observers.created;
    expect([...observer!.observed]).toEqual(threads);
    observer!.report(threads);
    expect(threads.every((th) => th.classList.contains("replies__thread--stuck"))).toBe(true);
  });

  test("after a page turn: armed before the update shows them, observed only when the turn finishes", async () => {
    const page: { root?: Element } = {};
    // What the update shows: the replies section's classes, right when it shows it.
    const turns = fakeViewTransitions({ probe: () => page.root?.querySelector(".replies")?.className });
    const t = await start("#/", { turns }); // León, whose older neighbour Naia has replies
    page.root = t.root;
    await t.settle(); // Naia prepared
    t.go(`#/d/${NAIA.rkey}`);
    await t.settle(); // the update ran; the turn has not finished
    const [turn] = turns.started;
    expect(turn!.probed).toBe("replies replies--sticking");
    expect(t.observers.created).toHaveLength(0);
    turn!.finish();
    await t.settle();
    expect(t.observers.created).toHaveLength(1);
  });

  test("navigating away stops the notes of the page left behind", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await t.settle();
    const [observer] = t.observers.created;
    expect(observer!.disconnected).toBe(false);
    t.go("#/indice");
    expect(observer!.disconnected).toBe(true);
  });

  test("without IntersectionObserver nothing is armed", async () => {
    const w = fakeWindow(`#/d/${NAIA.rkey}`);
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn: server().fn, storage: null, now: () => NOW, preloadImage: () => {} }, w.win);
    stop = app.stop;
    await app.render();
    expect(root.querySelector(".replies")).not.toBeNull();
    expect(root.querySelector(".replies--sticking")).toBeNull();
  });
});

describe("swipe between drawings (swipe-navigation 2.1)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    closeViewer();
    location.hash = "";
  });

  /**
   * The app on the jsdom window (the viewer needs its document). jsdom does not
   * follow a link on `click()`, so the test records which arrow was activated.
   */
  async function start(hash: string, { scale }: { scale?: number } = {}) {
    location.hash = hash;
    const win = scale === undefined ? window : (new Proxy(window, { get: (t, k) => (k === "visualViewport" ? { scale } : Reflect.get(t, k, t)) }) as Window);
    const root = document.createElement("main");
    document.body.append(root);
    const activated: string[] = [];
    root.addEventListener("click", (e) => {
      const a = (e.target as Element).closest("a.pager__link");
      if (a) activated.push(`${a.getAttribute("rel")} ${a.getAttribute("href")}`);
    });
    const app = startApp(root, { config: CONFIG, fetchFn: server({ catalog: threeDrawings }).fn, storage: null, now: () => NOW, preloadImage: () => {} }, win);
    stop = () => {
      app.stop();
      root.remove();
    };
    await app.render();
    const drawing = () => root.querySelector<HTMLElement>(".drawing")!;
    return { root, drawing, activated };
  }
  const left = { x: 280, y: 300 };
  const right = { x: 80, y: 300 };

  test("Swipe right to left: activates Seguinte, to the older drawing", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    swipe(t.drawing(), left, right);
    expect(t.activated).toEqual([`next #/d/${VELLO}`]);
  });

  test("Swipe left to right: activates Anterior, to the newer drawing", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    swipe(t.drawing(), right, left);
    expect(t.activated).toEqual([`prev #/d/${LEON}`]);
  });

  test("No drawing in that direction: nothing happens", async () => {
    const t = await start(`#/d/${LEON}`); // the newest
    swipe(t.drawing(), right, left);
    expect(t.activated).toEqual([]);
    swipe(t.drawing(), left, right); // the other way still works
    expect(t.activated).toEqual([`next #/d/${NAIA.rkey}`]);
  });

  test("Viewer open: a swipe across it does not change the drawing", async () => {
    const t = await start(`#/d/${NAIA.rkey}`);
    await vi.waitFor(() => expect(t.root.querySelector(".post__zoom")).not.toBeNull());
    t.root.querySelector<HTMLButtonElement>(".post__zoom")!.click();
    const viewer = document.querySelector("dialog.viewer")!;
    expect(viewer).not.toBeNull();
    swipe(viewer, left, right);
    expect(t.activated).toEqual([]);
  });

  test("Page zoomed in: a sideways move does not change the drawing", async () => {
    const t = await start(`#/d/${NAIA.rkey}`, { scale: 2 });
    swipe(t.drawing(), left, right);
    expect(t.activated).toEqual([]);
  });
});

describe("renderDrawing (6.2)", () => {
  const render = (post: PostView, drawing: Drawing = NAIA, cards = [] as never[]) =>
    renderDrawing({ drawing, post, neighbours: findDrawing(catalog, drawing.rkey), cards, config: CONFIG, i18n, now: NOW });

  test("real drawing: image with alt and intrinsic size, clean text, name and date", () => {
    const el = render(rootPost());
    const img = el.querySelector("img")!;
    expect(img.alt).toBe("umha chispa de auto-colantes desenhados a mao");
    expect(img.getAttribute("width")).toBeTruthy();
    expect(img.hasAttribute("style")).toBe(false); // the square and object-fit come from post.css
    expect(el.querySelector(".post__text")?.textContent).toBe("Prova de desenho");
    expect(el.querySelector(".post__byline strong")?.textContent).toBe("Naia");
    // The rings: one, the sheet's first child, empty and hidden from assistive technology (spiral-notebook-sheet 2.1).
    const rings = el.querySelectorAll(".post__rings");
    expect(rings.length).toBe(1);
    expect(el.querySelector(".post")!.firstElementChild).toBe(rings[0]);
    expect(rings[0]!.textContent).toBe("");
    expect(rings[0]!.getAttribute("aria-hidden")).toBe("true");
    const time = el.querySelector("time")!;
    expect(time.textContent).toBe("há 2 d");
    expect(time.getAttribute("datetime")).toBe(new Date(NAIA.record.createdAt!).toISOString());
    expect(time.title).toMatch(/\d\d\/\d\d\/\d\d/);
  });

  test("image-viewer 1.1: the page shows thumb; fullsize only when there is no thumb", () => {
    const post = rootPost();
    const { thumb, fullsize } = post.embed!.images![0]!;
    expect(render(post).querySelector("img")?.getAttribute("src")).toBe(thumb);
    delete post.embed!.images![0]!.thumb;
    expect(render(post).querySelector("img")?.getAttribute("src")).toBe(fullsize);
  });

  test("a text with <script> is shown literally", () => {
    const evil: Drawing = { ...NAIA, record: { ...NAIA.record, text: '<script>alert(1)</script><img src=x onerror=alert(1)> #caderno', facets: [] } };
    const el = render(rootPost(), evil);
    expect(el.querySelector("script")).toBeNull();
    expect(el.querySelectorAll("img")).toHaveLength(1);
    expect(el.querySelector(".post__text")?.textContent).toContain("<script>alert(1)</script>");
  });

  test("with 0 likes and 0 shares there are no counters; no replyCount", () => {
    const post = { ...rootPost(), likeCount: 0, repostCount: 0, quoteCount: 0, replyCount: 5 };
    const el = render(post);
    expect(el.querySelector(".post__stat--likes")).toBeNull();
    expect(el.querySelector(".post__stat--shares")).toBeNull();
    expect(el.textContent).not.toContain("5");
  });

  test("counters with plurals", () => {
    expect(render({ ...rootPost(), likeCount: 1 }).querySelector(".post__stat--likes")?.textContent).toBe("Fiz feliz a 1 amiga 🥰");
    expect(render({ ...rootPost(), likeCount: 20 }).querySelector(".post__stat--likes")?.textContent).toBe("Fiz feliz a 20 amigas 🥰");
    expect(render({ ...rootPost(), repostCount: 3, quoteCount: 1 }).querySelector(".post__stat--shares")?.textContent).toBe("Partilhado 4 vezes");
  });

  test("only the first of several images; also in recordWithMedia", () => {
    const leon = catalog.find((d) => d.rkey === "3n2hlw4u4k22y")!;
    const post = (drawingPosts as { posts: PostView[] }).posts.find((p) => p.uri?.endsWith("3n2hlw4u4k22y"))!;
    const el = render(post, leon);
    expect(el.querySelectorAll("img")).toHaveLength(1);
    expect(el.querySelector("img")?.alt).toBe("arte");
    const rwm = { ...post, embed: { $type: "app.bsky.embed.recordWithMedia#view", media: post.embed } };
    expect(render(rwm as PostView, leon).querySelector("img")?.alt).toBe("arte");
  });

  test("image without alt and post without an image", () => {
    const p = rootPost();
    p.embed!.images![0]!.alt = "";
    expect(render(p).querySelector("img")?.getAttribute("alt")).toBe("");
    expect(render({ ...rootPost(), embed: undefined }).querySelector("img")).toBeNull();
  });

  test("image-viewer 2.1: the image is a button with an accessible name", () => {
    const withAlt = rootPost();
    withAlt.embed!.images![0]!.alt = "Na praia";
    const el = render(withAlt);
    const button = el.querySelector<HTMLButtonElement>(".post__media > .post__zoom")!;
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.getAttribute("aria-label")).toBe("Na praia. Ver o desenho em grande");
    expect(button.querySelector(":scope > .post__image")?.getAttribute("alt")).toBe("Na praia");
    const noAlt = rootPost();
    noAlt.embed!.images![0]!.alt = "";
    const el2 = render(noAlt);
    expect(el2.querySelector(".post__zoom")?.getAttribute("aria-label")).toBe("Ver o desenho em grande");
    expect(el2.querySelector(".post__image")?.getAttribute("alt")).toBe("");
    // A final full stop or ellipsis is not repeated in the name; the img keeps its alt.
    for (const alt of ["Na praia.", "Na praia…", "Na praia ...", " Na praia. "]) {
      const p = rootPost();
      p.embed!.images![0]!.alt = alt;
      const e = render(p);
      expect(e.querySelector(".post__zoom")?.getAttribute("aria-label")).toBe("Na praia. Ver o desenho em grande");
      expect(e.querySelector(".post__image")?.getAttribute("alt")).toBe(alt);
    }
    const dots = rootPost();
    dots.embed!.images![0]!.alt = "...";
    expect(render(dots).querySelector(".post__zoom")?.getAttribute("aria-label")).toBe("Ver o desenho em grande");
    expect(render({ ...rootPost(), embed: undefined }).querySelector(".post__zoom")).toBeNull();
  });

  test("the navigation has an accessible name from the dictionary", () => {
    expect(render(rootPost()).querySelector("nav")?.getAttribute("aria-label")).toBe("Navegação entre desenhos");
  });

  test("multi-line text and a link in the drawing's text", () => {
    const text = "Na praia\nco avó https://example.org #caderno";
    const enc = new TextEncoder();
    const r = (part: string) => {
      const byteStart = enc.encode(text.slice(0, text.indexOf(part))).length;
      return { byteStart, byteEnd: byteStart + enc.encode(part).length };
    };
    const d: Drawing = {
      ...NAIA,
      record: {
        ...NAIA.record,
        text,
        facets: [
          { index: r("https://example.org"), features: [{ $type: "app.bsky.richtext.facet#link", uri: "https://example.org" }] },
          { index: r("#caderno"), features: [{ $type: "app.bsky.richtext.facet#tag", tag: "caderno" }] },
        ],
      },
    };
    const p = render(rootPost(), d).querySelector(".post__text")!;
    expect(p.textContent).toBe("Na praia\nco avó https://example.org");
    expect(p.querySelector("a")?.getAttribute("href")).toBe("https://example.org");
  });

  test("previous and next links according to the catalogue", () => {
    const el = render(rootPost()); // Naia is the oldest: only "previous", to the newer one
    expect(el.querySelector("a[rel=next]")).toBeNull();
    expect(el.querySelector("a[rel=prev]")?.getAttribute("href")).toBe("#/d/3n2hlw4u4k22y");
    expect(el.querySelector('a[href="#/indice"]')).toBeNull(); // the index is in the header
  });
});

describe("rendering in two phases (1.1)", () => {
  const shell = (drawing: Drawing = NAIA) => renderDrawingShell({ drawing, neighbours: findDrawing(catalog, drawing.rkey), config: CONFIG, i18n, now: NOW });
  /** The sheet inside the `drawing` block. */
  const sheet = (s: ReturnType<typeof shell>) => s.element.querySelector(":scope > .drawing__sheet > .post")!;
  /** The sheet's first child with content: the one after the decorative rings (spiral-notebook-sheet 2.1). */
  const firstContent = (s: ReturnType<typeof shell>) => sheet(s).querySelector(":scope > .post__rings + *");

  test("image-viewer 4.3: the slot is reserved with the record's proportion before the image", () => {
    const setAttribute = vi.spyOn(Element.prototype, "setAttribute");
    const s = shell();
    const fig = s.element.querySelector<HTMLElement>("figure.post__media")!;
    expect(fig).not.toBeNull();
    expect(fig.style.aspectRatio).toBe("1840 / 1380");
    expect(fig.style.length).toBe(1); // nothing else from the code
    expect(setAttribute.mock.calls.filter(([name]) => name === "style")).toEqual([]); // only CSSOM
    setAttribute.mockRestore();
    expect(fig.querySelector("img")).toBeNull();
    expect(firstContent(s)).toBe(fig); // the text goes below and does not move
    expect(s.element.querySelector(".post__text")?.textContent).toBe("Prova de desenho");
    expect(s.element.querySelector(".post__byline strong")?.textContent).toBe("Naia");
    expect(s.element.querySelector("nav a[rel=prev]")).not.toBeNull();
  });

  test("image-viewer 4.3: landscape record, invalid values and the AppView's proportion on fill", () => {
    const withRatio = (aspectRatio: unknown) => {
      const embed = structuredClone(NAIA.record.embed) as { images: { aspectRatio?: unknown }[] };
      if (aspectRatio === undefined) delete embed.images[0]!.aspectRatio;
      else embed.images[0]!.aspectRatio = aspectRatio;
      return shell({ ...NAIA, record: { ...NAIA.record, embed } });
    };
    const ratio = (s: ReturnType<typeof shell>) => s.element.querySelector<HTMLElement>("figure")!.style.aspectRatio;

    expect(ratio(withRatio({ width: 1840, height: 1320 }))).toBe("1840 / 1320");
    for (const bad of [undefined, { width: 0, height: 10 }, { width: -1, height: 10 }, { width: "1", height: 1 }, { width: Infinity, height: 1 }, null]) {
      const s = withRatio(bad);
      expect(ratio(s), JSON.stringify(bad)).toBe(""); // the square default from post.css
      const post = rootPost();
      post.embed!.images![0]!.aspectRatio = { width: 800, height: 600 };
      s.fill(post, []);
      expect(ratio(s)).toBe("800 / 600"); // the AppView's, when the record had none
      expect(s.element.querySelectorAll("figure img")).toHaveLength(1);
    }

    // With the record's proportion, the AppView's does not replace it.
    const s = withRatio({ width: 1, height: 1 });
    const post = rootPost();
    post.embed!.images![0]!.aspectRatio = { width: 800, height: 600 };
    s.fill(post, []);
    expect(ratio(s)).toBe("1 / 1");
  });

  test("also with recordWithMedia", () => {
    const media = NAIA.record.embed;
    const d: Drawing = { ...NAIA, record: { ...NAIA.record, embed: { $type: "app.bsky.embed.recordWithMedia", record: {}, media } } };
    expect(shell(d).element.querySelector("figure.post__media")).not.toBeNull();
  });

  test("a record without aspectRatio (or with an invalid one) reserves the slot all the same", () => {
    const embed = structuredClone(NAIA.record.embed) as { images: { aspectRatio?: unknown }[] };
    delete embed.images[0]!.aspectRatio;
    for (const e of [embed, { $type: "app.bsky.embed.images", images: [{ aspectRatio: { width: 0, height: "x" } }] }]) {
      const s = shell({ ...NAIA, record: { ...NAIA.record, embed: e } });
      expect(firstContent(s)?.tagName).toBe("FIGURE");
      s.fill(rootPost(), []);
      expect(s.element.querySelectorAll("figure")).toHaveLength(1);
      expect(s.element.querySelector("figure img")?.getAttribute("alt")).toBe("umha chispa de auto-colantes desenhados a mao");
    }
  });

  test("a record without an image reserves no slot and gives no errors", () => {
    for (const e of [undefined, { $type: "app.bsky.embed.images", images: [] }, { $type: "app.bsky.embed.external", external: {} }]) {
      const s = shell({ ...NAIA, record: { ...NAIA.record, embed: e } });
      expect(s.element.querySelector("figure")).toBeNull();
      s.fill(rootPost(), []);
      expect(s.element.querySelector("figure img")?.getAttribute("alt")).toBe("umha chispa de auto-colantes desenhados a mao");
      expect(firstContent(s)?.tagName).toBe("FIGURE");
    }
  });

  test("on filling, the image takes the same slot, with counters and cards", () => {
    const s = shell();
    const fig = s.element.querySelector("figure")!;
    const reply: PostView = { uri: "at://x/app.bsky.feed.post/r", author: { did: "did:plc:outra", handle: "luzia.bsky.social" }, record: { text: "chulo!" } };
    s.fill({ ...rootPost(), likeCount: 2 }, [{ reply, followups: [] }]);
    expect(s.element.querySelectorAll("figure")).toHaveLength(1);
    expect(s.element.querySelector("figure")).toBe(fig);
    expect(fig.querySelector("img")?.alt).toBe("umha chispa de auto-colantes desenhados a mao");
    expect([...s.element.children].map((c) => c.classList[0])).toEqual(["drawing__sheet", "replies"]);
    expect([...s.element.firstElementChild!.children].map((c) => c.classList[0])).toEqual(["post", "pager"]);
    expect([...sheet(s).children].map((c) => c.classList[0])).toEqual(["post__rings", "post__media", "post__text", "post__byline", "post__stat"]);
  });

  test("reply-notes: the drawing block holds the sheet and, after it, the replies", () => {
    const reply: PostView = { uri: "at://x/app.bsky.feed.post/r", author: { did: "did:plc:outra", handle: "luzia.bsky.social" }, record: { text: "chulo!" } };
    const s = shell();
    expect(s.element.matches("div.drawing")).toBe(true);
    s.fill(rootPost(), [{ reply, followups: [] }]);
    expect(s.element.querySelector(":scope > .drawing__sheet + .replies")).not.toBeNull();
    expect(s.element.querySelector(".post .replies, .drawing__sheet .replies")).toBeNull();
    expect(s.element.querySelector(".drawing__sheet > .post + .pager")).not.toBeNull();
    expect(s.element.querySelector(".post .pager")).toBeNull();

    const empty = shell();
    empty.fill(rootPost(), []);
    expect([...empty.element.children].map((c) => c.className)).toEqual(["drawing__sheet"]);
  });

  test("AppView post without an image: the slot is removed", () => {
    const s = shell();
    s.fill({ ...rootPost(), embed: undefined }, []);
    expect(s.element.querySelector("figure")).toBeNull();
  });

  test("with the thread failing, the text, the arrows and the error message are shown", () => {
    const s = shell();
    s.fail();
    expect([...s.element.children].map((c) => c.className)).toEqual(["drawing__sheet"]);
    expect(s.element.querySelector("figure")).toBeNull();
    expect(firstContent(s)?.textContent).toBe("Não foi possível carregar este desenho.");
    expect(s.element.querySelector(".post__text")?.textContent).toBe("Prova de desenho");
    expect(s.element.querySelector(".post__byline strong")?.textContent).toBe("Naia");
    expect(s.element.querySelector("nav a[rel=prev]")).not.toBeNull(); // the arrows stay
    expect(s.element.querySelector('nav a[href="#/indice"]')).toBeNull();
  });
});

describe("cards (6.3)", () => {
  async function cardsEl() {
    const { fn } = server();
    const data = await loadDrawing({ config: CONFIG, fetchFn: fn, storage: null, rkey: NAIA.rkey, now: NOW });
    if (data.state !== "ok") throw new Error("hilo");
    return renderDrawing({ drawing: NAIA, post: data.post, neighbours: findDrawing(catalog, NAIA.rkey), cards: data.cards, config: CONFIG, i18n, now: NOW });
  }

  test("a card with the reply and its descendants on one indented level", async () => {
    const el = await cardsEl();
    const cards = el.querySelectorAll(".replies__thread");
    expect(cards).toHaveLength(1);
    const card = cards[0]!;
    expect(card.querySelector(":scope > .reply .reply__text")?.textContent).toBe("chulo!");
    const followups = [...card.querySelectorAll(".replies__followups > .reply")];
    expect(followups.map((f) => f.querySelector(".reply__text")?.textContent)).toEqual(["☠️", "👺", "obrigada!"]);
    expect(card.querySelectorAll(".replies__followups .replies__followups")).toHaveLength(0);
  });

  test("names: displayName/handle for others, the list tag for the notebook; no avatar or images", async () => {
    const el = await cardsEl();
    const names = [...el.querySelectorAll(".reply footer strong")].map((s) => s.textContent);
    expect(names.at(-1)).toBe("Naia");
    expect(names[0]).toBeTruthy();
    expect(el.querySelector(".replies img")).toBeNull();
    expect(el.textContent).not.toContain("ocultada");
    expect(el.textContent).not.toContain("😍");
    expect(el.textContent).not.toContain("cumu?");
  });

  test("reply links in a new tab; mentions and javascript: as text", () => {
    const text = "mira https://example.org @abuela.bsky.social e clic";
    const enc = new TextEncoder();
    const r = (part: string) => {
      const byteStart = enc.encode(text.slice(0, text.indexOf(part))).length;
      return { byteStart, byteEnd: byteStart + enc.encode(part).length };
    };
    const reply: PostView = {
      uri: "at://x/app.bsky.feed.post/r",
      cid: "c",
      author: { did: "did:plc:outra", handle: "luzia.bsky.social", displayName: "  " },
      record: {
        text,
        createdAt: new Date(NOW - 3600_000).toISOString(),
        facets: [
          { index: r("https://example.org"), features: [{ $type: "app.bsky.richtext.facet#link", uri: "https://example.org" }] },
          { index: r("@abuela.bsky.social"), features: [{ $type: "app.bsky.richtext.facet#mention", did: "did:plc:a" }] },
          { index: r("clic"), features: [{ $type: "app.bsky.richtext.facet#link", uri: "javascript:alert(1)" }] },
        ],
      },
    };
    const el = renderDrawing({ drawing: NAIA, post: rootPost(), neighbours: findDrawing(catalog, NAIA.rkey), cards: [{ reply, followups: [] }], config: CONFIG, i18n, now: NOW });
    const links = [...el.querySelectorAll(".replies a")];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("https://example.org");
    expect(links[0]?.getAttribute("target")).toBe("_blank");
    expect(links[0]?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(el.querySelector(".reply footer strong")?.textContent).toBe("luzia.bsky.social");
  });

  test("reply with text and an image: only the text; reply without text: name and date", () => {
    const base = { author: { did: "did:plc:outra", handle: "luzia.bsky.social", displayName: "Luzia", avatar: "https://cdn.example/a.jpg" } };
    const withImage: PostView = {
      ...base,
      uri: "at://x/app.bsky.feed.post/i",
      cid: "c1",
      record: { text: "mira!", createdAt: new Date(NOW - 7200_000).toISOString() },
      embed: { $type: "app.bsky.embed.images#view", images: [{ fullsize: "https://cdn.example/f.jpg", thumb: "https://cdn.example/t.jpg", alt: "foto" }] },
    } as PostView;
    const empty: PostView = { ...base, uri: "at://x/app.bsky.feed.post/e", cid: "c2", record: { text: "", createdAt: new Date(NOW - 3600_000).toISOString() } } as PostView;
    const el = renderDrawing({ drawing: NAIA, post: rootPost(), neighbours: findDrawing(catalog, NAIA.rkey), cards: [{ reply: withImage, followups: [empty] }], config: CONFIG, i18n, now: NOW });
    const replies = [...el.querySelectorAll(".reply")];
    expect(el.querySelector(".replies img")).toBeNull();
    expect(replies[0]?.querySelector(".reply__text")?.textContent).toBe("mira!");
    expect(replies[1]?.querySelector(".reply__text")).toBeNull();
    expect(replies[1]?.querySelector("strong")?.textContent).toBe("Luzia");
    expect(replies[1]?.querySelector("time")?.textContent).toBe("há 1 h");
  });

  test("reply-notes: reply byline reads \"Toquinho, há 16 h\"; an invalid date leaves only the name", () => {
    const at = (createdAt: string): PostView => ({
      uri: "at://x/app.bsky.feed.post/t",
      author: { did: "did:plc:outra", handle: "toquinho.bsky.social", displayName: "Toquinho" },
      record: { text: "que bonito", createdAt },
    });
    const byline = (p: PostView) => renderReply(p, CONFIG, i18n, NOW).querySelector("footer")!;
    expect(byline(at(new Date(NOW - 16 * 3600_000).toISOString())).textContent).toBe("Toquinho, há 16 h");
    const invalid = byline(at("not a date"));
    expect(invalid.textContent).toBe("Toquinho");
    expect(invalid.querySelector("time")).toBeNull();
  });

  test("no visible replies: no cards or notices", () => {
    const el = renderDrawing({ drawing: NAIA, post: rootPost(), neighbours: findDrawing(catalog, NAIA.rkey), cards: [], config: CONFIG, i18n, now: NOW });
    expect(el.querySelector(".replies")).toBeNull();
    expect(el.textContent).not.toMatch(/pendente|oculta/i);
  });
});

describe("index (6.4)", () => {
  const many = (n: number): Drawing[] =>
    Array.from({ length: n }, (_, i) => ({
      rkey: `r${i}`,
      uri: `at://${DID}/app.bsky.feed.post/r${i}`,
      record: { createdAt: new Date(NOW - i * 86400_000).toISOString() },
      nombre: i % 2 ? "Naia" : null,
    }));

  test("name and date at once; 30 drawings make 2 getPosts requests", async () => {
    const drawings = many(30);
    const view = renderIndex(drawings, i18n, NOW);
    const items = view.element.querySelectorAll("li");
    expect(items).toHaveLength(30);
    expect(items[0]?.querySelector("strong")?.textContent).toBe("o caderno");
    expect(items[1]?.querySelector("strong")?.textContent).toBe("Naia");
    expect(items[0]?.querySelector("time")).not.toBeNull();
    expect(items[0]?.querySelector("a")?.getAttribute("href")).toBe("#/d/r0");

    const { fn, calls } = mockFetch((url) =>
      json({
        posts: url.searchParams.getAll("uris").map((uri, i) => ({
          uri,
          embed: i === 0 ? { $type: "app.bsky.embed.external#view" } : { $type: "app.bsky.embed.images#view", images: [{ thumb: `https://cdn.example/${i}.jpg`, alt: "a" }] },
        })),
      }),
    );
    await loadThumbnails(CONFIG, fn, view);
    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.url.searchParams.getAll("uris").length)).toEqual([25, 5]);
    expect(items[0]?.querySelector("img")).toBeNull(); // no image: no thumbnail
    expect(items[1]?.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example/1.jpg");
  });

  test("with the real posts: the one without an image has no thumbnail", async () => {
    const view = renderIndex(catalog, i18n, NOW);
    const { fn } = mockFetch(() => json(drawingPosts));
    await loadThumbnails(CONFIG, fn, view);
    expect([...view.element.querySelectorAll("li")].map((li) => li.querySelectorAll("img").length)).toEqual([1, 1]);
  });

  test("if getPosts fails, the index stays without thumbnails", async () => {
    const view = renderIndex(many(3), i18n, NOW);
    const { fn } = mockFetch(() => json({ error: "x" }, 500));
    await loadThumbnails(CONFIG, fn, view);
    expect(view.element.querySelectorAll("li")).toHaveLength(3);
    expect(view.element.querySelector("img")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// BEM classes and styles (change arquitectura-estilos)
// ---------------------------------------------------------------------------

/** BEM pattern in English: block, optional `__element` and `--modifier`, in kebab-case. */
const BEM = /^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$/;
/** The old classes in Galician: they cannot come back as a block, element or modifier. */
const OLD_CLASSES = ["debuxo", "imaxe", "texto", "autoria", "gustos", "partilhas", "respostas", "tarxeta", "seguimento", "resposta", "indice", "miniatura", "estado"];

/** Classes of `root` (itself included) that do not follow the convention. */
function badClasses(root: Element): string[] {
  const classes = new Set<string>();
  for (const node of [root, ...root.querySelectorAll("[class]")]) node.classList.forEach((c) => classes.add(c));
  return [...classes].filter((c) => !BEM.test(c) || c.split(/__|--/).some((part) => OLD_CLASSES.includes(part)));
}


describe("BEM classes and styles", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    location.hash = "";
  });
  async function open(hash: string, fetchFn = server().fn) {
    location.hash = hash;
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn, storage: null, now: () => NOW });
    stop = app.stop;
    const done = app.render();
    const loading = root.cloneNode(true) as Element;
    await done;
    return { root, loading };
  }
  /** Naia's drawing with neighbours on both sides, likes, shares and the real card with a follow-up. */
  async function fullDrawing() {
    const data = await loadDrawing({ config: CONFIG, fetchFn: server().fn, storage: null, rkey: NAIA.rkey, now: NOW });
    if (data.state !== "ok") throw new Error("hilo");
    const leon = catalog.find((d) => d.rkey === LEON)!;
    const post = { ...data.post, likeCount: 3, repostCount: 1 };
    return renderDrawing({ drawing: NAIA, post, neighbours: { older: leon, current: NAIA, newer: leon }, cards: data.cards, config: CONFIG, i18n, now: NOW });
  }

  test("renderTime: with a class it sets it on the <time>; without one, no class attribute", () => {
    const iso = new Date(NOW - 3600_000).toISOString();
    expect(renderTime(iso, i18n, NOW, "byline__date")?.className).toBe("byline__date");
    expect(renderTime(iso, i18n, NOW)?.hasAttribute("class")).toBe(false);
  });

  test("full drawing: post and pager blocks", async () => {
    const el = await fullDrawing();
    for (const sel of [".post", ".post__media", ".post__zoom", ".post__image", ".post__text", ".post__byline", ".post__stat--likes", ".post__stat--shares", ".pager__link--prev", ".pager__link--next"]) {
      expect(el.matches(sel) || el.querySelector(sel) !== null, sel).toBe(true);
    }
    for (const a of el.querySelectorAll(".pager__link")) expect(a.querySelector(":scope > .pager__label"), a.className).not.toBeNull();
    expect(el.querySelector(".post .pager")).toBeNull();
    expect(el.querySelector(".post__stat--likes")?.textContent).toBe("Fiz feliz a 3 amigas 🥰"); // the texts are still in Galician
  });

  test("first drawing (the newest): only pager__link--next, no pager__link--index", () => {
    const leon = catalog.find((d) => d.rkey === LEON)!;
    const el = renderDrawing({ drawing: leon, post: rootPost(), neighbours: findDrawing(catalog, LEON), cards: [], config: CONFIG, i18n, now: NOW });
    expect(el.querySelector(".pager__link--prev")).toBeNull();
    expect(el.querySelector(".pager__link--next")).not.toBeNull();
    expect(el.querySelector(".pager__link--index")).toBeNull();
  });

  test("card with a follow-up: replies__thread > reply + replies__followups > reply--followup", async () => {
    const thread = (await fullDrawing()).querySelector(".replies .replies__thread")!;
    expect(thread.querySelector(":scope > .reply:not(.reply--followup)")).not.toBeNull();
    const followups = thread.querySelectorAll(":scope > .replies__followups > .reply.reply--followup");
    expect(followups.length).toBeGreaterThan(0);
  });

  test("shared byline in the drawing, the replies and the index", async () => {
    const el = await fullDrawing();
    const post = el.querySelector(".post__byline")!;
    expect([...post.classList]).toEqual(["post__byline", "byline", "byline--large"]); // the modifier only in the drawing
    expect(post.querySelector(".byline__name")?.textContent).toBe("Naia");
    expect(post.querySelector("time.byline__date")).not.toBeNull();
    expect(post.textContent).toMatch(/^Naia, há /); // "name, date"
    const replies = el.querySelectorAll(".reply");
    expect(replies.length).toBeGreaterThan(0);
    for (const reply of replies) expect(reply.lastElementChild?.matches("footer.reply__footer")).toBe(true); // after the text
    expect(el.querySelector(".reply header, .reply__header")).toBeNull();
    for (const header of el.querySelectorAll(".reply > footer")) {
      expect([...header.classList]).toEqual(["reply__footer", "byline", "byline--note"]);
      expect(header.querySelector(".byline__name")).not.toBeNull();
      expect(header.querySelector("time.byline__date")).not.toBeNull();
    }
  });

  test("index with two drawings: post-list__item > post-card with thumb and byline", async () => {
    const view = renderIndex(catalog, i18n, NOW);
    expect(view.element.matches(".post-list")).toBe(true);
    expect(view.element.querySelector(".post-list__title")).not.toBeNull();
    const items = view.element.querySelectorAll(".post-list__items > .post-list__item");
    expect(items).toHaveLength(2);
    for (const item of items) {
      const card = item.querySelector(":scope > .post-card")!;
      expect(card.querySelector(".post-card__thumb")).not.toBeNull();
      expect(card.querySelector(".post-card__byline.byline .byline__name")).not.toBeNull();
      expect(card.querySelector(".byline--large")).toBeNull();
      expect(card.querySelector(".byline")?.textContent).toMatch(/^[^,]+, (há |agora|\d)/); // "name, date"
    }
    await loadThumbnails(CONFIG, mockFetch(() => json(drawingPosts)).fn, view);
    expect(badClasses(view.element)).toEqual([]);
  });

  test("status messages with their modifier", async () => {
    const loading = await open("#/");
    expect(loading.loading.querySelector(".status.status--loading")).not.toBeNull();
    const notFound = await open("#/d/3mwso7oovnp2u");
    expect(notFound.root.querySelector(".status.status--not-found")?.textContent).toContain("Este desenho não existe.");
    const empty = await open("#/", server({ catalog: () => json({ records: [] }) }).fn);
    expect(empty.root.querySelector(".status.status--empty")).not.toBeNull();
    const error = await open("#/", server({ catalog: () => json({ error: "x" }, 500) }).fn);
    expect(error.root.querySelector(".status.status--error")).not.toBeNull();
    const threadError = await open(`#/d/${NAIA.rkey}`, server({ thread: () => json({ error: "x" }, 500) }).fn);
    expect(threadError.root.querySelector(".status.status--error")?.textContent).toBe("Não foi possível carregar este desenho.");
    for (const r of [loading.loading, notFound.root, empty.root, error.root, threadError.root]) expect(badClasses(r)).toEqual([]);
  });

  test("every class of the drawing follows BEM; the checker rejects the old ones", async () => {
    expect(badClasses(await fullDrawing())).toEqual([]);
    const probe = document.createElement("div");
    probe.innerHTML = '<p class="debuxo"></p><p class="post__texto"></p><p class="Post"></p><p class="post_text"></p>';
    expect(badClasses(probe)).toEqual(["debuxo", "post__texto", "Post", "post_text"]);
  });

  test("index.html has no inline styles", () => {
    expect(indexHtml).toContain('<main id="app"');
    expect(indexHtml).not.toMatch(/<style[\s>]/i);
    expect(indexHtml).not.toMatch(/\sstyle\s*=/i);
  });


});

// ---------------------------------------------------------------------------
// Image viewer in the app (change image-viewer)
// ---------------------------------------------------------------------------

describe("image viewer in the app (image-viewer 3.1, 3.2)", () => {
  const FULL = /\/img\/feed_fullsize\//;
  let stop: (() => void) | undefined;
  let root: HTMLElement;
  let images: ReturnType<typeof fakeImages>;
  const viewer = () => document.querySelector<HTMLDialogElement>("dialog.viewer");
  const settle = () => new Promise((r) => setTimeout(r, 10));

  afterEach(async () => {
    stop?.();
    stop = undefined;
    if (viewer()) {
      const popped = nextPopState();
      closeViewer();
      await popped;
    }
    root?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (location.hash) {
      const popped = nextPopState();
      location.hash = "";
      await popped;
    }
  });

  /** App on `win`, with the root in the document so the focus can return to it. */
  async function start(win?: Window) {
    images = fakeImages();
    vi.stubGlobal("Image", images.FakeImage);
    const preloaded: string[] = [];
    const clock = { t: NOW };
    root = document.createElement("main");
    document.body.append(root);
    const app = startApp(root, { config: CONFIG, fetchFn: server().fn, storage: null, now: () => clock.t, preloadImage: (src) => preloaded.push(src) }, win);
    stop = app.stop;
    await app.render();
    await vi.waitFor(() => expect(root.querySelector(".post__zoom")).not.toBeNull());
    return { app, preloaded, clock };
  }

  test("no fullsize before opening; the click on .post__zoom opens the viewer with the thumbnail", async () => {
    const w = fakeWindow(`#/d/${NAIA.rkey}`);
    const { preloaded } = await start(w.win);
    await vi.waitFor(() => expect(preloaded.length).toBeGreaterThan(0));
    await settle();
    const srcs = [...document.querySelectorAll("img")].map((i) => i.getAttribute("src") ?? "");
    expect([...srcs, ...preloaded].filter((u) => FULL.test(u))).toEqual([]);
    const loaded = () => images.created.map((i) => i.getAttribute("src") ?? "").filter((u) => FULL.test(u));
    expect(loaded()).toEqual([]);

    const zoom = root.querySelector<HTMLButtonElement>(".post__zoom")!;
    zoom.click();
    const dialog = viewer()!;
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector(".viewer__image")?.getAttribute("src")).toBe(zoom.querySelector("img")?.getAttribute("src"));
    expect(loaded()).toHaveLength(1); // the full image, only now

    const popped = nextPopState();
    dialog.querySelector<HTMLButtonElement>(".viewer__close")!.click();
    await popped;
    expect(document.activeElement).toBe(zoom);
  });

  test("a return after 10 minutes in the background closes the viewer and removes its entry", async () => {
    const w = fakeWindow(`#/d/${NAIA.rkey}`);
    const { clock } = await start(w.win);
    root.querySelector<HTMLButtonElement>(".post__zoom")!.click();
    expect(isViewerState(history.state)).toBe(true);
    const back = vi.spyOn(history, "back");
    const popped = nextPopState();
    w.doc.visibilityState = "hidden";
    w.doc.dispatchEvent(new Event("visibilitychange"));
    clock.t += 11 * 60_000;
    w.doc.visibilityState = "visible";
    w.doc.dispatchEvent(new Event("visibilitychange"));
    expect(viewer()).toBeNull();
    await popped;
    expect(back).toHaveBeenCalledTimes(1);
    expect(isViewerState(history.state)).toBe(false);
  });

  test("a navigation to another drawing while open closes it without going back", async () => {
    location.hash = `#/d/${NAIA.rkey}`;
    await nextPopState();
    await start();
    root.querySelector<HTMLButtonElement>(".post__zoom")!.click();
    expect(viewer()?.open).toBe(true);
    const back = vi.spyOn(history, "back");
    location.hash = `#/d/${LEON}`;
    await vi.waitFor(() => expect(root.querySelector(".post__byline strong")?.textContent).toBe("León"));
    await settle();
    expect(viewer()).toBeNull();
    expect(back).not.toHaveBeenCalled();
    expect(location.hash).toBe(`#/d/${LEON}`);
  });

  test("at start-up a leftover viewer state is replaced", async () => {
    history.pushState({ viewer: true }, "");
    const stopApp = startApp(document.createElement("main"), { config: CONFIG, fetchFn: server().fn, storage: null, now: () => NOW }).stop;
    expect(history.state).toBeNull();
    stopApp();
  });
});

// ---------------------------------------------------------------------------
// Site header (change page-navigation)
// ---------------------------------------------------------------------------

describe("site header (page-navigation 1.1)", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    location.hash = "";
  });
  function start(hash: string, fetchFn = server().fn) {
    location.hash = hash;
    const root = document.createElement("main");
    const header = document.createElement("header");
    header.className = "site-header";
    const app = startApp(root, { config: CONFIG, fetchFn, storage: null, now: () => NOW, header });
    stop = app.stop;
    return { root, header, app };
  }
  const logo = (h: Element) => h.querySelector<HTMLAnchorElement>(".site-header__logo");
  const index = (h: Element) => h.querySelector<HTMLAnchorElement>(".site-header__index");

  test("Header on a drawing: caderno to the home, Todos os desenhos to the index", async () => {
    const { header, app } = start(`#/d/${NAIA.rkey}`);
    await app.render();
    expect(logo(header)?.textContent).toBe("caderno");
    expect(logo(header)?.getAttribute("href")).toBe("#/");
    expect(index(header)?.textContent).toBe("Todos os desenhos");
    expect(index(header)?.getAttribute("href")).toBe("#/indice");
    expect(index(header)?.hasAttribute("aria-current")).toBe(false);
    expect(header.textContent).toBe("caderno Todos os desenhos"); // reads without CSS
    expect(badClasses(header)).toEqual([]);
  });

  test("Header on the index: aria-current only there, removed when leaving", async () => {
    const { header, app } = start("#/indice");
    await app.render();
    expect(index(header)?.getAttribute("aria-current")).toBe("page");
    expect(logo(header)?.hasAttribute("aria-current")).toBe(false);
    location.hash = "#/";
    await app.render();
    expect(index(header)?.hasAttribute("aria-current")).toBe(false);
  });

  test("Header on a status message: there while loading and on errors", async () => {
    const { header, app, root } = start("#/", server({ catalog: () => json({ error: "x" }, 500) }).fn);
    const done = app.render();
    expect(root.textContent).toBe("A carregar…");
    expect(index(header)).not.toBeNull();
    await done;
    expect(root.textContent).toBe("Não foi possível carregar o caderno.");
    expect(logo(header)).not.toBeNull();
  });

  test("Link from any page: drawing, index and not found", async () => {
    for (const hash of [`#/d/${NAIA.rkey}`, "#/indice", "#/d/3mwso7oovnp2u"]) {
      const { header, app } = start(hash);
      await app.render();
      expect(header.querySelectorAll('a[href="#/indice"]'), hash).toHaveLength(1);
      stop?.();
    }
  });

  test("without a header the app still works", async () => {
    location.hash = "#/";
    const root = document.createElement("main");
    const app = startApp(root, { config: CONFIG, fetchFn: server().fn, storage: null, now: () => NOW });
    stop = app.stop;
    await app.render();
    expect(root.querySelector(".post")).not.toBeNull();
  });

  test("index.html has the header before main", () => {
    expect(indexHtml).toMatch(/<header class="site-header" id="site-header"><\/header>\s*<main id="app"/);
  });
});

describe("pager in book order (page-navigation 2.1)", () => {
  const newer: Drawing = { ...NAIA, rkey: "3newer" };
  const older: Drawing = { ...NAIA, rkey: "3older" };
  const pager = (neighbours: { older: Drawing | null; newer: Drawing | null }) =>
    renderDrawingShell({ drawing: NAIA, neighbours: { ...neighbours, current: NAIA }, config: CONFIG, i18n, now: NOW }).element.querySelector("nav.pager")!;
  const links = (nav: Element) => [...nav.querySelectorAll("a")].map((a) => [a.className, a.getAttribute("rel"), a.getAttribute("href"), a.textContent]);

  test("Drawing in the middle: previous at the left to the newer, next at the right to the older", () => {
    expect(links(pager({ older, newer }))).toEqual([
      ["pager__link pager__link--prev", "prev", "#/d/3newer", "Anterior"],
      ["pager__link pager__link--next", "next", "#/d/3older", "Seguinte"],
    ]);
  });

  test("Newest drawing: only next, to the older", () => {
    expect(links(pager({ older, newer: null }))).toEqual([["pager__link pager__link--next", "next", "#/d/3older", "Seguinte"]]);
  });

  test("Oldest drawing: only previous, to the newer", () => {
    expect(links(pager({ older: null, newer }))).toEqual([["pager__link pager__link--prev", "prev", "#/d/3newer", "Anterior"]]);
  });

  test("Names of the links: the label is the link's only content", () => {
    const nav = pager({ older, newer });
    expect(nav.getAttribute("aria-label")).toBe("Navegação entre desenhos");
    for (const a of nav.querySelectorAll("a")) {
      expect(a.children).toHaveLength(1);
      expect(a.firstElementChild?.matches("span.pager__label")).toBe(true);
    }
    expect(nav.textContent).toBe("Anterior Passa a página deslizando o dedo Seguinte"); // reads without CSS
  });

  test("the swipe hint sits between the arrows, hidden from screen readers (swipe-navigation 2.1)", () => {
    for (const [neighbours, before, after] of [
      [{ older, newer }, "prev", "next"],
      [{ older, newer: null }, null, "next"],
      [{ older: null, newer }, "prev", null],
    ] as const) {
      const nav = pager(neighbours);
      const hint = nav.querySelector(".pager__hint")!;
      expect(hint.textContent).toBe("Passa a página deslizando o dedo");
      expect(hint.getAttribute("aria-hidden")).toBe("true");
      const rels = [...nav.children].map((c) => c.getAttribute("rel") ?? c.className);
      expect(rels).toEqual([before, "pager__hint", after].filter(Boolean));
    }
  });

  test("the index page has no pager", () => {
    expect(renderIndex(catalog, i18n, NOW).element.querySelector(".pager")).toBeNull();
  });
});
