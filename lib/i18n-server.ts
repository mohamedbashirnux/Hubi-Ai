import "server-only";
import { cookies } from "next/headers";
import { defaultLocale, getMessages, isLocale, LOCALE_COOKIE, type Locale } from "./i18n";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : defaultLocale;
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: getMessages(locale) };
}
