/**
 * Interface strings: dictionaries per language, overridable strings and
 * plurals with `Intl.PluralRules`. No DOM, so that it can be tested outside the browser.
 *
 * Adapted from `src/i18n.ts` in atproto-comments
 * (https://github.com/arinspunk/atproto-comments, commit dd311b7).
 * Copyright (c) 2026 arinspunk. MIT License.
 */

/** Forms of a string with a number, by `Intl.PluralRules` category. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

const GL = {
  // Dates
  now: "agora",
  minutes: "m",
  hours: "h",
  days: "d",
  months: "me",
  /** Pattern of the relative date; `{t}` is "16 h", "2 d"… Not used for "agora" or the short date. */
  relative: "há {t}",
  // Authorship
  genericName: "o caderno",
  /** Between the name and the date in a byline: "Toquinho, há 16 h". */
  bylineSeparator: ", ",
  // Counters
  likes: { one: "Fiz feliz a {n} amiga 🥰", other: "Fiz feliz a {n} amigas 🥰" } as PluralForms,
  shared: { one: "Partilhado {n} vez", other: "Partilhado {n} vezes" } as PluralForms,
  /** Name of the notebook, in the header until there is a logo. */
  siteName: "caderno",
  // Navigation
  /** Accessible name of the navigation between drawings. */
  navLabel: "Navegação entre desenhos",
  previous: "Anterior",
  next: "Seguinte",
  /** In the bottom bar on touch screens: how to pass the page (swipe-navigation). */
  swipeHint: "Passa a página deslizando o dedo",
  index: "Todos os desenhos",
  home: "Início",
  // Image viewer
  /** Accessible name of the drawing's image when it has `alt` text. */
  viewImageWithAlt: "{alt}. Ver o desenho em grande",
  /** Accessible name of the drawing's image when its `alt` is empty. */
  viewImage: "Ver o desenho em grande",
  /** Close button of the viewer. */
  close: "Fechar",
  // Status messages
  loading: "A carregar…",
  error: "Não foi possível carregar o caderno.",
  threadError: "Não foi possível carregar este desenho.",
  empty: "O caderno ainda está vazio.",
  notFound: "Este desenho não existe.",
};

/** Key of an interface string. */
export type StringKey = keyof typeof GL;

/** Keys whose value has plural forms. */
export type PluralKey = { [K in StringKey]: (typeof GL)[K] extends PluralForms ? K : never }[StringKey];

/** Keys of simple strings. */
export type SimpleKey = Exclude<StringKey, PluralKey>;

export type Dictionary = { [K in StringKey]: K extends PluralKey ? PluralForms : string };

/** Languages with a built-in dictionary. */
export const DICTIONARIES: Record<string, Dictionary> = { gl: GL };

export const DEFAULT_LANG = "gl";

/** Interface resolved for one language. */
export interface I18n {
  /** Language of the dictionary used (the one asked for, or `gl`). */
  lang: string;
  /** BCP 47 locale for `Intl` (dates and plurals). */
  locale: string;
  t(key: SimpleKey, vars?: Record<string, string | number>): string;
  /** String with a number: picks the plural form of `n` and fills in `{n}`. */
  tn(key: PluralKey, n: number, vars?: Record<string, string | number>): string;
}

const PLURAL_KEYS = new Set<string>(
  Object.entries(GL).filter(([, v]) => typeof v === "object").map(([k]) => k),
);
const KEYS = new Set<string>(Object.keys(GL));

function isPluralForms(value: unknown): value is PluralForms {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return typeof (value as { other?: unknown }).other === "string" && entries.every(([, v]) => typeof v === "string");
}

/** Keeps only known keys and values of the right type. Anything that is not an object gives `{}`. */
export function pickStrings(value: unknown): Partial<Dictionary> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (!KEYS.has(k)) continue;
    if (PLURAL_KEYS.has(k) ? isPluralForms(v) : typeof v === "string") out[k] = v;
  }
  return out as Partial<Dictionary>;
}

/** A valid locale for `Intl`, or `fallback` if it is empty or not supported. */
export function resolveLocale(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([raw])[0] ?? fallback;
  } catch {
    return fallback;
  }
}

function fill(str: string, vars?: Record<string, string | number>): string {
  if (!vars) return str;
  let out = str;
  for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

/**
 * Builds the interface for `lang`, with `gl` as the base and fallback
 * language, and the overridden strings on top.
 */
export function createI18n(lang: string | undefined, overrides?: unknown): I18n {
  const code = (lang ?? "").split("-")[0]?.toLowerCase() ?? "";
  const resolved = code in DICTIONARIES ? code : DEFAULT_LANG;
  const dict: Dictionary = { ...GL, ...DICTIONARIES[resolved], ...pickStrings(overrides) };
  const locale = resolveLocale(resolved === code ? lang : resolved, DEFAULT_LANG);
  let rules: Intl.PluralRules;
  try {
    rules = new Intl.PluralRules(locale);
  } catch {
    rules = new Intl.PluralRules(DEFAULT_LANG);
  }
  return {
    lang: resolved,
    locale,
    t: (key, vars) => fill(dict[key], vars),
    tn: (key, n, vars) => {
      const forms = dict[key];
      const form = forms[rules.select(n)] ?? forms.other;
      return fill(form, { n, ...vars });
    },
  };
}
