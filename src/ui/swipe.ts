/**
 * Swiping between drawings on a touch screen (swipe-navigation, decision 1).
 *
 * Passive Touch Events, never `preventDefault`, and `touch-action` untouched:
 * scrolling, pinch zoom and panning a zoomed-in page stay the browser's. A
 * horizontal move only counts once the finger lifts. Nothing on the drawing
 * page scrolls sideways; anything that does in the future must stop the swipe.
 */

/** Shortest horizontal move that counts, in CSS px. */
export const SWIPE_MIN_DX = 56;
/** The move must be at least this many times wider than tall. */
const SWIPE_RATIO = 2;
/** Longest gesture, in ms: a slow drag is not a swipe. */
const SWIPE_MAX_MS = 800;
/** Gestures that start this close to a side edge belong to the browser (back and forward). */
export const SWIPE_EDGE = 24;

export interface SwipeHandlers {
  /** Right to left, as turning a page forward. */
  toOlder(): void;
  /** Left to right. */
  toNewer(): void;
}

/** Calls `toOlder` or `toNewer` when a one-finger horizontal swipe ends on `element`. */
export function onSwipe(element: HTMLElement, win: Window, { toOlder, toNewer }: SwipeHandlers): void {
  let start: { x: number; y: number; t: number } | null = null;

  element.addEventListener(
    "touchstart",
    (e) => {
      const touch = e.touches.length === 1 ? e.touches[0] : undefined;
      // A second finger means zoom or something else: forget the gesture.
      start = touch ? { x: touch.clientX, y: touch.clientY, t: e.timeStamp } : null;
    },
    { passive: true },
  );

  element.addEventListener(
    "touchcancel",
    () => {
      start = null;
    },
    { passive: true },
  );

  element.addEventListener(
    "touchend",
    (e) => {
      const from = start;
      start = null;
      const touch = e.changedTouches[0];
      if (!from || !touch || e.touches.length > 0) return;
      const dx = touch.clientX - from.x;
      const dy = touch.clientY - from.y;
      if (Math.abs(dx) < SWIPE_MIN_DX || Math.abs(dx) < SWIPE_RATIO * Math.abs(dy)) return;
      if (e.timeStamp - from.t > SWIPE_MAX_MS) return;
      const width = win.innerWidth;
      if (from.x < SWIPE_EDGE || (width > 0 && from.x > width - SWIPE_EDGE)) return;
      // Zoomed in, a sideways move pans the view.
      const scale = win.visualViewport?.scale ?? 1;
      if (Math.abs(scale - 1) > 0.01) return;
      if (dx < 0) toOlder();
      else toNewer();
    },
    { passive: true },
  );
}
