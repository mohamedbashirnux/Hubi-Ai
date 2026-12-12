import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { config } from "@/lib/config";
import { countBillableChecksToday } from "@/lib/check";
import { CheckForm } from "@/components/CheckForm";

export const metadata: Metadata = { title: "Check an image" };

export default async function CheckPage() {
  const user = await requireUser("/check");
  const used = await countBillableChecksToday(user.id);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Check an image</h1>
      <CheckForm
        maxMb={config.maxUploadBytes / 1024 / 1024}
        limit={config.dailyCheckLimit}
        remaining={Math.max(0, config.dailyCheckLimit - used)}
      />
    </div>
  );
}
