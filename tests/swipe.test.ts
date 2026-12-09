// @vitest-environment jsdom
import { describe, expect, test, vi } from "vitest";
import { onSwipe, SWIPE_EDGE, SWIPE_MIN_DX } from "../src/ui/swipe.ts";
import { swipe, touch } from "./touch.ts";

describe("onSwipe (swipe-navigation 1.1)", () => {
  function setup({ width = 360, scale }: { width?: number; scale?: number } = {}) {
    const element = document.createElement("div");
    const win = { innerWidth: width, ...(scale === undefined ? {} : { visualViewport: { scale } }) } as unknown as Window;
    const toOlder = vi.fn();
    const toNewer = vi.fn();
    onSwipe(element, win, { toOlder, toNewer });
    const calls = () => [toOlder.mock.calls.length, toNewer.mock.calls.length];
    return { element, calls };
  }
  const y = 300;

  test("right to left goes to the older drawing, left to right to the newer one", () => {
    const t = setup();
    swipe(t.element, { x: 300, y }, { x: 120, y: y + 10 });
    expect(t.calls()).toEqual([1, 0]);
    swipe(t.element, { x: 60, y }, { x: 240, y: y - 10 });
    expect(t.calls()).toEqual([1, 1]);
  });

  test("a zoom of 1 counts as not zoomed in", () => {
    const t = setup({ scale: 1.005 });
    swipe(t.element, { x: 300, y }, { x: 120, y });
    expect(t.calls()).toEqual([1, 0]);
  });

  test.each([
    ["short", { x: 200, y }, { x: 200 - SWIPE_MIN_DX + 1, y }, 200],
    ["slow", { x: 300, y }, { x: 100, y }, 900],
    ["mostly vertical", { x: 200, y: 100 }, { x: 120, y: 300 }, 200],
    ["from the left edge", { x: SWIPE_EDGE - 1, y }, { x: 250, y }, 200],
    ["from the right edge", { x: 360 - SWIPE_EDGE + 1, y }, { x: 100, y }, 200],
  ])("a %s move does nothing", (_, from, to, ms) => {
    const t = setup();
    swipe(t.element, from, to, ms);
    expect(t.calls()).toEqual([0, 0]);
  });

  test("zoomed in, a sideways move pans and does nothing", () => {
    const t = setup({ scale: 2 });
    swipe(t.element, { x: 300, y }, { x: 100, y });
    expect(t.calls()).toEqual([0, 0]);
  });

  test("two fingers do nothing, even when one lifts after a sideways move", () => {
    const t = setup();
    touch.start(t.element, [{ x: 300, y }, { x: 200, y: 400 }]);
    touch.end(t.element, [{ x: 200, y: 400 }], { x: 100, y });
    expect(t.calls()).toEqual([0, 0]);
    // A second finger arriving during a one-finger gesture drops it too.
    touch.start(t.element, [{ x: 300, y }]);
    touch.start(t.element, [{ x: 300, y }, { x: 200, y: 400 }]);
    touch.end(t.element, [], { x: 100, y });
    expect(t.calls()).toEqual([0, 0]);
  });

  test("a cancelled gesture does nothing", () => {
    const t = setup();
    touch.start(t.element, [{ x: 300, y }]);
    touch.cancel(t.element);
    touch.end(t.element, [], { x: 100, y });
    expect(t.calls()).toEqual([0, 0]);
  });

  test("the listeners are passive", () => {
    const element = document.createElement("div");
    const add = vi.spyOn(element, "addEventListener");
    onSwipe(element, { innerWidth: 360 } as Window, { toOlder: () => {}, toNewer: () => {} });
    const types = add.mock.calls.map(([type, , options]) => [type, (options as AddEventListenerOptions).passive]);
    expect(types.sort()).toEqual([
      ["touchcancel", true],
      ["touchend", true],
      ["touchstart", true],
    ]);
  });
});
