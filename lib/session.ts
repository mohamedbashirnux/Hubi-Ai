import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** Data Access Layer: every protected page/route goes through these helpers. */
export async function getUser() {
  const session = await auth();
  return session?.user?.id ? session.user : null;
}

export async function requireUser(next = "/check") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
