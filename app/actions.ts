"use server";

import { cookies } from "next/headers";
import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";

export type AuthFormState = { error?: "errInvalid" | "errRateLimited" | "errEmailTaken" | "errValidation" | "errGeneric" };

/** Only allow redirects to paths on this site. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/check";
}

export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 365 * 24 * 3600,
    sameSite: "lax",
  });
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safeNext(formData.get("next")),
    });
    return {};
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      return { error: code === "rate_limited" ? "errRateLimited" : "errInvalid" };
    }
    throw e; // successful login throws a redirect, let Next handle it
  }
}

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(200),
});

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const ip = await clientIp();
  const rl = rateLimit(`register:ip:${ip}`, config.rateLimit.loginPerWindow, config.rateLimit.windowMs);
  if (!rl.ok) return { error: "errRateLimited" };

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "errValidation" };
  const { name, email, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) return { error: "errEmailTaken" };

  await prisma.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12) },
  });

  try {
    await signIn("credentials", { email, password, redirectTo: safeNext(formData.get("next")) });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { error: "errGeneric" };
    throw e;
  }
}

export async function googleLoginAction(formData: FormData) {
  await signIn("google", { redirectTo: safeNext(formData.get("next")) });
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
