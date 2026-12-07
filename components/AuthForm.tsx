"use client";

import Link from "next/link";
import { useActionState } from "react";
import { googleLoginAction, loginAction, registerAction, type AuthFormState } from "@/app/actions";
import { useI18n } from "./I18nProvider";

export function AuthForm({
  mode,
  next,
  googleEnabled,
  oauthError,
}: {
  mode: "login" | "register";
  next: string;
  googleEnabled: boolean;
  oauthError: boolean;
}) {
  const { t } = useI18n();
  const a = t.auth;
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    mode === "login" ? loginAction : registerAction,
    {},
  );
  const error = state.error ? a[state.error] : oauthError ? a.errOAuth : null;
  const nextQs = next !== "/check" ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-center text-2xl font-bold">{mode === "login" ? a.loginTitle : a.registerTitle}</h1>

      <div className="card space-y-4">
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {googleEnabled && (
          <>
            <form action={googleLoginAction}>
              <input type="hidden" name="next" value={next} />
              <button type="submit" className="btn-secondary w-full">
                <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
                  <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6z" />
                  <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6C6.6 42.6 14.6 48 24 48z" />
                </svg>
                {a.google}
              </button>
            </form>
            <div className="flex items-center gap-3 text-xs uppercase text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              {a.or}
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        <form action={action} className="space-y-3">
          <input type="hidden" name="next" value={next} />
          {mode === "register" && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium">{a.name}</span>
              <input name="name" required maxLength={80} autoComplete="name" className="input" />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-sm font-medium">{a.email}</span>
            <input name="email" type="email" required autoComplete="email" inputMode="email" className="input" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">{a.password}</span>
            <input
              name="password"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className="input"
            />
            {mode === "register" && <span className="mt-1 block text-xs text-slate-500">{a.passwordHint}</span>}
          </label>
          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending ? "…" : mode === "login" ? a.loginButton : a.registerButton}
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-sm text-slate-600">
        {mode === "login" ? a.noAccount : a.haveAccount}{" "}
        <Link href={(mode === "login" ? "/register" : "/login") + nextQs} className="font-semibold text-brand-600">
          {mode === "login" ? a.registerLink : a.loginLink}
        </Link>
      </p>
    </div>
  );
}
