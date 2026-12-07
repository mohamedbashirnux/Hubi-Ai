"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { logoutAction, setLocale } from "@/app/actions";
import { useI18n } from "./I18nProvider";

type NavUser = { name: string; role: "USER" | "ADMIN" } | null;

export function Navbar({ user }: { user: NavUser }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchLanguage() {
    startTransition(async () => {
      await setLocale(locale === "so" ? "en" : "so");
      router.refresh();
    });
  }

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
        <Link href="/" className="mr-auto flex items-center gap-2 text-xl font-extrabold text-brand-600">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white">✓</span>
          Hubi
        </Link>

        {user && (
          <>
            <Link href="/check" className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100 sm:block">
              {t.nav.check}
            </Link>
            <Link href="/history" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100">
              {t.nav.history}
            </Link>
            {user.role === "ADMIN" && (
              <Link href="/admin" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100">
                {t.nav.admin}
              </Link>
            )}
          </>
        )}

        <button
          type="button"
          onClick={switchLanguage}
          disabled={pending}
          aria-label={t.nav.language}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold uppercase hover:bg-slate-50"
        >
          {locale === "so" ? "EN" : "SO"}
        </button>

        {user ? (
          <form action={logoutAction}>
            <button type="submit" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              {t.nav.logout}
            </button>
          </form>
        ) : (
          <Link href="/login" className="rounded-lg bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600">
            {t.nav.login}
          </Link>
        )}
      </nav>
    </header>
  );
}
