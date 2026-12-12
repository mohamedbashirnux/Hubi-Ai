import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleEnabled } from "@/auth";
import { getUser } from "@/lib/session";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/check";
  if (await getUser()) redirect(next);

  return <AuthForm mode="login" next={next} googleEnabled={googleEnabled} oauthError={typeof sp.error === "string"} />;
}
