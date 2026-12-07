import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getT } from "@/lib/i18n-server";
import { getUser } from "@/lib/session";
import { I18nProvider } from "@/components/I18nProvider";
import { Navbar } from "@/components/Navbar";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t.meta.title,
    description: t.meta.description,
    metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4189dd",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [{ locale, t }, user] = await Promise.all([getT(), getUser()]);

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <I18nProvider locale={locale} t={t}>
          <Navbar user={user ? { name: user.name ?? user.email ?? "", role: user.role } : null} />
          <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:py-10">{children}</main>
          <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
            {t.footer.text}
          </footer>
        </I18nProvider>
      </body>
    </html>
  );
}
