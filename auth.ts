import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

type Role = "USER" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
}

class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

const LOGIN_LIMIT = Number(process.env.RATE_LIMIT_LOGIN || 10);
const LOGIN_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 600) * 1000;

const providers = [
  Credentials({
    credentials: { email: {}, password: {} },
    async authorize(credentials, request) {
      const parsed = loginSchema.safeParse(credentials);
      if (!parsed.success) return null;
      const { email, password } = parsed.data;

      const ip = request?.headers?.get("x-forwarded-for")?.split(",")[0].trim() || "local";
      const byIp = rateLimit(`login:ip:${ip}`, LOGIN_LIMIT * 3, LOGIN_WINDOW_MS);
      const byEmail = rateLimit(`login:email:${email}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
      if (!byIp.ok || !byEmail.ok) throw new RateLimitedError();

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash) {
        await bcrypt.hash(password, 12); // keep timing similar for unknown emails
        return null;
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return null;
      return { id: user.id, email: user.email, name: user.name, image: user.image };
    },
  }),
];

// Google login is enabled only when its keys are set in .env.
if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    // Google verifies email ownership, so linking to an existing email/password account is safe.
    Google({ allowDangerousEmailAccountLinking: true }) as unknown as (typeof providers)[number],
  );
}

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Credentials login requires JWT sessions.
  session: { strategy: "jwt", maxAge: 30 * 24 * 3600 },
  trustHost: true, // needed behind nginx later; AUTH_URL can also be set in .env
  pages: { signIn: "/login" },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      if (token.sub && (user || !token.role)) {
        const db = await prisma.user.findUnique({ where: { id: token.sub }, select: { role: true } });
        token.role = db?.role ?? "USER";
      }
      return token;
    },
    async session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = (token.role as Role) ?? "USER";
      return session;
    },
  },
});
