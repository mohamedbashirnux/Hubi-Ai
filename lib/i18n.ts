import so from "@/messages/so.json";
import en from "@/messages/en.json";

export const locales = ["so", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "so";
export const LOCALE_COOKIE = "hubi_locale";

export type Messages = typeof so;
const dictionaries: Record<Locale, Messages> = { so, en };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}

export { format } from "./format";
