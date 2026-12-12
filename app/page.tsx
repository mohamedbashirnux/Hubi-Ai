import Link from "next/link";
import { config } from "@/lib/config";
import { getUser } from "@/lib/session";
import { verdictLabel } from "@/lib/verdict";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function HomePage() {
  const user = await getUser();
  const maxMb = config.maxUploadBytes / 1024 / 1024;
  const ai = Math.round(config.verdictAiThreshold * 100);
  const real = Math.round(config.verdictRealThreshold * 100);

  return (
    <div className="flex flex-col gap-14">
      <section className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Check if an image was made by AI</h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Upload an image or paste a link. Hubi tells you how likely it is that AI made it, and which tool was probably
          used.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href="/check">Check an image</Link>
          </Button>
          {!user && (
            <Button size="lg" variant="outline" asChild>
              <Link href="/register">Create an account</Link>
            </Button>
          )}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          {config.dailyCheckLimit} free checks a day. JPG, PNG or WEBP, up to {maxMb} MB.
        </p>
      </section>

      <section className="grid gap-4 border-t pt-8 md:grid-cols-[14rem_1fr]">
        <h2 className="font-medium">How to read the result</h2>
        <div className="max-w-2xl">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-0">AI probability</TableHead>
                <TableHead>What Hubi says</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="pl-0 tabular-nums">{ai}% or more</TableCell>
                <TableCell>{verdictLabel.AI}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="pl-0 tabular-nums">
                  Between {real}% and {ai}%
                </TableCell>
                <TableCell>{verdictLabel.UNCERTAIN}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="pl-0 tabular-nums">{real}% or less</TableCell>
                <TableCell>{verdictLabel.REAL}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="grid gap-4 border-t pt-8 md:grid-cols-[14rem_1fr]">
        <h2 className="font-medium">It can be wrong</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          The result is an estimate, not proof. Real photos are sometimes flagged and AI images are sometimes missed.
          Before you publish or share, look for the original source too.
        </p>
      </section>
    </div>
  );
}
