import { requireUser } from "@/lib/session";
import { config } from "@/lib/config";
import { countBillableChecksToday } from "@/lib/check";
import { getT } from "@/lib/i18n-server";
import { CheckForm } from "@/components/CheckForm";

export default async function CheckPage() {
  const user = await requireUser("/check");
  const [{ t }, used] = await Promise.all([getT(), countBillableChecksToday(user.id)]);

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold">{t.check.title}</h1>
      <p className="mt-1 text-slate-600">{t.check.subtitle}</p>
      <CheckForm
        maxMb={config.maxUploadBytes / 1024 / 1024}
        limit={config.dailyCheckLimit}
        remaining={Math.max(0, config.dailyCheckLimit - used)}
      />
    </div>
  );
}
