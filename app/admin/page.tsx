import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { config, startOfToday } from "@/lib/config";
import { getT } from "@/lib/i18n-server";

export default async function AdminPage() {
  await requireAdmin();
  const { t, locale } = await getT();
  const today = startOfToday();

  const [users, checks, checksToday, hiveToday, hiveTotal, cacheHits, cacheHitsToday] = await Promise.all([
    prisma.user.count(),
    prisma.userCheck.count(),
    prisma.userCheck.count({ where: { createdAt: { gte: today } } }),
    // Every ImageCheck row is exactly one Hive call.
    prisma.imageCheck.count({ where: { createdAt: { gte: today } } }),
    prisma.imageCheck.count(),
    prisma.userCheck.count({ where: { fromCache: true } }),
    prisma.userCheck.count({ where: { fromCache: true, createdAt: { gte: today } } }),
  ]);

  const money = (n: number) =>
    new Intl.NumberFormat(locale === "so" ? "so-SO" : "en-US", { style: "currency", currency: "USD", maximumFractionDigits: 3 }).format(n);
  const a = t.admin;

  const stats: [string, string | number][] = [
    [a.totalUsers, users],
    [a.totalChecks, checks],
    [a.checksToday, checksToday],
    [a.hiveCallsToday, hiveToday],
    [a.hiveCallsTotal, hiveTotal],
    [a.cacheHitsToday, cacheHitsToday],
    [a.cacheHits, cacheHits],
    [a.costToday, money(hiveToday * config.hive.costPerCall)],
    [a.costTotal, money(hiveTotal * config.hive.costPerCall)],
  ];

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{a.title}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
