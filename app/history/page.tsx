import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { aiPercent, formatDate, verdictLabel, verdictText } from "@/lib/verdict";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await requireUser("/history");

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
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">History</h1>

      {items.length === 0 ? (
        <Empty className="border py-16">
          <EmptyHeader>
            <EmptyTitle>No checks yet</EmptyTitle>
            <EmptyDescription>Images you check will show up here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/check">Check an image</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Image</TableHead>
              <TableHead>Result</TableHead>
              <TableHead className="text-right">AI chance</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(({ id, createdAt, imageCheck }) => (
              // The link in "Result" covers the whole row.
              <TableRow key={id} className="relative">
                <TableCell>
                  <Image
                    src={`/api/image/${imageCheck.id}`}
                    alt=""
                    width={56}
                    height={56}
                    className="size-14 rounded-md border bg-muted object-cover"
                  />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/r/${imageCheck.id}`}
                    className={cn("font-medium after:absolute after:inset-0", verdictText[imageCheck.verdict])}
                  >
                    {verdictLabel[imageCheck.verdict]}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted-foreground sm:hidden">{formatDate(createdAt)}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{aiPercent(imageCheck.aiScore)}%</TableCell>
                <TableCell className="hidden text-right text-muted-foreground sm:table-cell">
                  {formatDate(createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
