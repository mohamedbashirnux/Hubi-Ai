import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isMockResult } from "@/lib/detector";
import { prisma } from "@/lib/prisma";
import { aiPercent, formatDate, verdictBar, verdictLabel, verdictText } from "@/lib/verdict";
import { cn } from "@/lib/utils";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = { title: "Result" };

// Result pages are shareable: anyone with the link (an unguessable id) can see the
// verdict and image. No user information is shown here.
export default async function ResultPage({ params }: PageProps<"/r/[id]">) {
  const { id } = await params;
  const check = await prisma.imageCheck.findUnique({
    where: { id },
    select: { id: true, aiScore: true, verdict: true, generator: true, createdAt: true, rawResponse: true },
  });
  if (!check) notFound();

  const percent = aiPercent(check.aiScore);
  const isMock = isMockResult(check.rawResponse);

  return (
    <div className="grid items-start gap-8 md:grid-cols-2">
      <div className="flex min-h-72 items-center justify-center rounded-lg border bg-muted/50 p-2">
        <Image
          src={`/api/image/${check.id}`}
          alt="The checked image"
          width={768}
          height={768}
          sizes="(max-width: 768px) 100vw, 480px"
          className="h-auto max-h-[32rem] w-auto max-w-full rounded-md object-contain"
          priority
        />
      </div>

      <div className="flex flex-col gap-6">
        {isMock && (
          <Alert>
            <AlertTitle>Test result</AlertTitle>
            <AlertDescription>This score is made up. It was saved while Hubi was in test mode.</AlertDescription>
          </Alert>
        )}

        <div>
          <h1 className={cn("text-2xl font-semibold tracking-tight", verdictText[check.verdict])}>
            {verdictLabel[check.verdict]}
          </h1>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight tabular-nums">{percent}%</span>
            <span className="text-sm text-muted-foreground">chance it was made by AI</span>
          </p>
          <Progress value={percent} aria-label="AI probability" className={cn("mt-3 h-2", verdictBar[check.verdict])} />
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y py-4 text-sm">
          {check.generator && (
            <>
              <dt className="text-muted-foreground">Likely made with</dt>
              <dd>{check.generator}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Checked</dt>
          <dd>{formatDate(check.createdAt)}</dd>
        </dl>

        <p className="text-sm text-muted-foreground">
          This is an estimate, not proof. Check other sources before you share or publish.
        </p>

        <div className="flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href="/check">Check another image</Link>
          </Button>
          <CopyLinkButton />
        </div>
      </div>
    </div>
  );
}
