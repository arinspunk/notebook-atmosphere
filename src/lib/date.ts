/**
 * Dates: relative time for display and the absolute date for the tooltip.
 * No DOM, so that it can be tested outside the browser.
 *
 * Adapted from `src/date.ts` in atproto-comments
 * (https://github.com/arinspunk/atproto-comments, commit dd311b7).
 * Copyright (c) 2026 arinspunk. MIT License.
 */

import type { I18n } from "./i18n.ts";

/** Whether `iso` is a string that parses as a valid date. */
export function isValidDate(iso: string | undefined | null): iso is string {
  if (!iso) return false;
  return !Number.isNaN(new Date(iso).getTime());
}

/**
 * Relative time ("agora", "há 5 m", "há 3 d"…) with the language's units, or the
 * locale's short date from 365 days on. Empty if the date is not valid.
 */
export function formatRelativeTime(iso: string | undefined, i18n: I18n, now: number = Date.now()): string {
  if (!isValidDate(iso)) return "";
  const date = new Date(iso);
  const delta = Math.floor((now - date.getTime()) / 1000);
  if (delta < 60) return i18n.t("now");
  const ago = (n: number, unit: "minutes" | "hours" | "days" | "months") =>
    i18n.t("relative", { t: `${n} ${i18n.t(unit)}` });
  if (delta < 3600) return ago(Math.floor(delta / 60), "minutes");
  if (delta < 86400) return ago(Math.floor(delta / 3600), "hours");
  if (delta < 2592000) return ago(Math.floor(delta / 86400), "days");
  if (delta < 31536000) return ago(Math.floor(delta / 2592000), "months");
  try {
    return new Intl.DateTimeFormat(i18n.locale, { dateStyle: "short" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** The locale's short date and time, for the tooltip. Empty if the date is not valid. */
export function formatAbsoluteDate(iso: string | undefined, locale: string): string {
  if (!isValidDate(iso)) return "";
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}
