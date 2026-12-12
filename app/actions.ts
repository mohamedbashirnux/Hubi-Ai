"use server";

import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** `name` and `email` are sent back so the form keeps them after an error. */
export type AuthFormState = { error?: string; name?: string; email?: string };

const RATE_LIMITED = "Too many attempts. Wait a few minutes and try again.";

function text(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : "";
}

/** Only allow redirects to paths on this site. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/check";
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData.get("email"));
  try {
    await signIn("credentials", {
      email,
      password: formData.get("password"),
      redirectTo: safeNext(formData.get("next")),
    });
    return {};
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      return { email, error: code === "rate_limited" ? RATE_LIMITED : "Wrong email or password." };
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
  const entered = { name: text(formData.get("name")), email: text(formData.get("email")) };

  const ip = await clientIp();
  const rl = rateLimit(`register:ip:${ip}`, config.rateLimit.loginPerWindow, config.rateLimit.windowMs);
  if (!rl.ok) return { ...entered, error: RATE_LIMITED };

  const parsed = registerSchema.safeParse({
    ...entered,
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ...entered, error: "Enter your name, a valid email, and a password of at least 8 characters." };
  }
  const { name, email, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) return { ...entered, error: "An account with this email already exists." };

  await prisma.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12) },
  });

  try {
    await signIn("credentials", { email, password, redirectTo: safeNext(formData.get("next")) });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { ...entered, error: "Your account was created, but login failed. Try logging in." };
    throw e;
  }
}

export async function googleLoginAction(formData: FormData) {
  await signIn("google", { redirectTo: safeNext(formData.get("next")) });
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
