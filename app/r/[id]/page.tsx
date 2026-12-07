import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n-server";
import { ShareButton } from "@/components/ShareButton";
import { verdictColors, verdictInfo } from "@/components/VerdictBadge";

// Result pages are shareable: anyone with the link (an unguessable id) can see the
// verdict and image. No user information is shown here.
export default async function ResultPage({ params }: PageProps<"/r/[id]">) {
  const { id } = await params;
  const [{ t, locale }, check] = await Promise.all([
    getT(),
    prisma.imageCheck.findUnique({
      where: { id },
      select: { id: true, aiScore: true, verdict: true, generator: true, createdAt: true },
    }),
  ]);
  if (!check) notFound();

  const v = verdictInfo(check.verdict, check.aiScore, t);
  const c = verdictColors[v.color];
  const percent = Math.round(check.aiScore * 100);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-bold">{t.result.title}</h1>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Image
          src={`/api/image/${check.id}`}
          alt=""
          width={768}
          height={768}
          sizes="(max-width: 640px) 100vw, 512px"
          className="max-h-[28rem] w-full object-contain"
          priority
        />
      </div>

      <section className={`rounded-2xl border-2 p-5 ${c.box}`}>
        <p className="text-3xl font-extrabold leading-tight">
          <span aria-hidden>{v.icon} </span>
          {v.label}
        </p>
        {v.sub && <p className="mt-1 font-semibold opacity-80">{v.sub}</p>}

        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/70" aria-hidden>
          <div className={`h-full ${c.bar}`} style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-xs font-semibold opacity-70">
          <span>0% AI</span>
          <span>100% AI</span>
        </div>

        {check.generator && (
          <p className="mt-4 text-sm">
            {t.result.generator}: <strong>{check.generator}</strong>
          </p>
        )}
      </section>

      <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">ℹ️ {t.result.disclaimer}</p>

      <p className="text-center text-xs text-slate-500">
        {t.result.checkedOn}: {check.createdAt.toLocaleString(locale === "so" ? "so-SO" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}
      </p>

      <div className="flex gap-2">
        <ShareButton />
        <Link href="/check" className="btn-primary flex-1">
          {t.result.checkAnother}
        </Link>
      </div>
    </div>
  );
}
