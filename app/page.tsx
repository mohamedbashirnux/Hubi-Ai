import Link from "next/link";
import { getT } from "@/lib/i18n-server";

export default async function HomePage() {
  const { t } = await getT();
  const h = t.home;

  return (
    <div className="space-y-10">
      <section className="pt-4 text-center sm:pt-10">
        <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          {h.badge}
        </span>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{h.title}</h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-slate-600 sm:text-lg">{h.subtitle}</p>
        <Link href="/check" className="btn-primary mt-8 w-full max-w-xs py-4 text-lg shadow-lg shadow-brand-500/20">
          {h.cta} →
        </Link>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">{h.how}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [h.step1Title, h.step1],
            [h.step2Title, h.step2],
            [h.step3Title, h.step3],
          ].map(([title, body]) => (
            <div key={title} className="card">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">⚠️ {h.note}</p>
    </div>
  );
}
