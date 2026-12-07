import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getT } from "@/lib/i18n-server";
import { verdictColors, verdictInfo } from "@/components/VerdictBadge";

export default async function HistoryPage() {
  const user = await requireUser("/history");
  const { t, locale } = await getT();

  // Ownership: only this user's checks.
  const items = await prisma.userCheck.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      createdAt: true,
      imageCheck: { select: { id: true, aiScore: true, verdict: true } },
    },
  });

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t.history.title}</h1>

      {items.length === 0 ? (
        <div className="card text-center">
          <p className="text-slate-600">{t.history.empty}</p>
          <Link href="/check" className="btn-primary mt-4">
            {t.history.start}
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const v = verdictInfo(item.imageCheck.verdict, item.imageCheck.aiScore, t);
            return (
              <li key={item.id}>
                <Link
                  href={`/r/${item.imageCheck.id}`}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 hover:border-brand-500"
                >
                  <Image
                    src={`/api/image/${item.imageCheck.id}`}
                    alt=""
                    width={64}
                    height={64}
                    className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${verdictColors[v.color].pill}`}>
                      {v.icon} {v.label}
                    </span>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.createdAt.toLocaleString(locale === "so" ? "so-SO" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <span aria-hidden className="pr-2 text-slate-400">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
