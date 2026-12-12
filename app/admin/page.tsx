import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { config, startOfToday } from "@/lib/config";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Admin" };

const number = new Intl.NumberFormat("en-US");
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 3 });

export default async function AdminPage() {
  await requireAdmin();
  const since = { createdAt: { gte: startOfToday() } };

  const [usersToday, users, checksToday, checks, callsToday, calls, cacheToday, cache] = await Promise.all([
    prisma.user.count({ where: since }),
    prisma.user.count(),
    prisma.userCheck.count({ where: since }),
    prisma.userCheck.count(),
    // Every ImageCheck row is one call to the detection API.
    prisma.imageCheck.count({ where: since }),
    prisma.imageCheck.count(),
    prisma.userCheck.count({ where: { fromCache: true, ...since } }),
    prisma.userCheck.count({ where: { fromCache: true } }),
  ]);

  const cost = (n: number) => money.format(n * config.detector.costPerCheck);

  const rows = [
    { label: "Users", today: number.format(usersToday), total: number.format(users) },
    { label: "Checks", today: number.format(checksToday), total: number.format(checks) },
    { label: "Detection API calls", today: number.format(callsToday), total: number.format(calls) },
    { label: "Saved results reused", today: number.format(cacheToday), total: number.format(cache) },
    { label: "Estimated cost", today: cost(callsToday), total: cost(calls) },
  ];

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Admin</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead />
            <TableHead className="text-right">Today</TableHead>
            <TableHead className="text-right">All time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.label}>
              <TableCell className="py-3">{r.label}</TableCell>
              <TableCell className="py-3 text-right tabular-nums">{r.today}</TableCell>
              <TableCell className="py-3 text-right tabular-nums">{r.total}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-4 text-sm text-muted-foreground">
        Cost is API calls × {money.format(config.detector.costPerCheck)}. Calls inside the free plan cost nothing.
        {config.detector.provider === "mock" && " Hubi is in test mode, so no real calls are being made."}
      </p>
    </div>
  );
}
