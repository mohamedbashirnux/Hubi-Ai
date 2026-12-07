import type { Verdict } from "@prisma/client";
import type { Messages } from "@/lib/i18n";
import { format } from "@/lib/format";

export function verdictInfo(verdict: Verdict, aiScore: number, t: Messages) {
  const ai = Math.round(aiScore * 100);
  if (verdict === "AI") {
    return { label: format(t.result.aiVerdict, { p: ai }), sub: null, color: "red" as const, icon: "🤖" };
  }
  if (verdict === "REAL") {
    return { label: t.result.realVerdict, sub: format(t.result.realPercent, { p: 100 - ai }), color: "green" as const, icon: "✅" };
  }
  return { label: t.result.uncertainVerdict, sub: format(t.result.uncertainDetail, { p: ai }), color: "amber" as const, icon: "❓" };
}

export const verdictColors = {
  red: { box: "border-red-200 bg-red-50 text-red-800", bar: "bg-red-500", pill: "bg-red-100 text-red-800" },
  green: { box: "border-green-200 bg-green-50 text-green-800", bar: "bg-green-500", pill: "bg-green-100 text-green-800" },
  amber: { box: "border-amber-200 bg-amber-50 text-amber-900", bar: "bg-amber-500", pill: "bg-amber-100 text-amber-900" },
};
