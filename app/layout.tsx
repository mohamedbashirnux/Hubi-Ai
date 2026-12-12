import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { getUser } from "@/lib/session";
import { Navbar } from "@/components/Navbar";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: { default: "Hubi: check if an image is AI-generated", template: "%s | Hubi" },
  description: "Upload an image and find out how likely it is that AI made it.",
  metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getUser();

  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Navbar user={user ? { name: user.name ?? null, email: user.email ?? "", role: user.role } : null} />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-12">{children}</main>
        <footer className="border-t">
          <p className="mx-auto max-w-5xl px-4 py-6 text-sm text-muted-foreground">
            Results are estimates, not proof.
          </p>
        </footer>
      </body>
    </html>
  );
}
