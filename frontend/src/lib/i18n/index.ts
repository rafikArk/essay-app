// The interface texts in English and Arabic (research R8).
// Each later feature adds its keys to en.json and to ar.json.
import { derived, get, writable } from "svelte/store";
import ar from "./ar.json";
import en from "./en.json";

export type Lang = "en" | "ar";
export type MessageKey = keyof typeof en;
export type Params = Record<string, string | number>;

const messages: Record<Lang, Record<MessageKey, string>> = { en, ar };

// Arabic locales use Arabic digits by default. The interface uses 0-9 only.
const intlLocales: Record<Lang, string> = {
  en: "en-US",
  ar: "ar-u-nu-latn-ca-gregory",
};

const current = writable<Lang>("en");

/** The interface language. Change it with setLanguage. */
export const language = { subscribe: current.subscribe };

/** Sets the interface language, and lang and dir on <html>. */
export function setLanguage(lang: Lang): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  current.set(lang);
}

function lookup(lang: Lang, key: MessageKey, params: Params = {}): string {
  return messages[lang][key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Gives one text in the current language. In a component, use $t. */
export function translate(key: MessageKey, params?: Params): string {
  return lookup(get(current), key, params);
}

/** A store of the translate function. It changes with the language. */
export const t = derived(
  current,
  (lang) => (key: MessageKey, params?: Params) => lookup(lang, key, params),
);

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(intlLocales[get(current)]).format(value);
}

/** Formats a time in milliseconds as a date. */
export function formatDate(
  time: number,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(intlLocales[get(current)], options).format(
    time,
  );
}
