/**
 * Synthetic touch gestures for the swipe-navigation tests (jsdom has no
 * `Touch`). Each event carries `touches`, `changedTouches` and a `timeStamp`
 * set by the test, so the gesture's duration does not depend on the clock.
 */

type Point = { x: number; y: number };

function touchEvent(type: string, touches: Point[], changed: Point[], timeStamp: number): Event {
  const toList = (points: Point[]) => points.map((p) => ({ clientX: p.x, clientY: p.y }));
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(e, {
    touches: { value: toList(touches) },
    changedTouches: { value: toList(changed) },
    timeStamp: { value: timeStamp },
  });
  return e;
}

/** A one-finger gesture from `from` to `to`, lasting `ms`. */
export function swipe(target: EventTarget, from: Point, to: Point, ms = 200): void {
  target.dispatchEvent(touchEvent("touchstart", [from], [from], 1000));
  target.dispatchEvent(touchEvent("touchend", [], [to], 1000 + ms));
}

/** Low-level steps, for multi-touch and cancelled gestures. */
export const touch = {
  start: (target: EventTarget, points: Point[], t = 1000) => target.dispatchEvent(touchEvent("touchstart", points, points, t)),
  end: (target: EventTarget, remaining: Point[], lifted: Point, t = 1200) => target.dispatchEvent(touchEvent("touchend", remaining, [lifted], t)),
  cancel: (target: EventTarget, t = 1100) => target.dispatchEvent(touchEvent("touchcancel", [], [], t)),
};
