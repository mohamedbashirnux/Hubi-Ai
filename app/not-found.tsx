import Link from "next/link";
import { getT } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="card mx-auto max-w-sm text-center">
      <p className="text-4xl">🔍</p>
      <p className="mt-2 font-semibold">{t.result.notFound}</p>
      <Link href="/check" className="btn-primary mt-4">
        {t.result.checkAnother}
      </Link>
    </div>
  );
}
