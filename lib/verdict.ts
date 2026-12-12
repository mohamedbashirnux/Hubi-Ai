import type { Verdict } from "@prisma/client";

export const verdictLabel: Record<Verdict, string> = {
  AI: "Likely AI-generated",
  REAL: "Likely real",
  UNCERTAIN: "Uncertain",
};

export const verdictText: Record<Verdict, string> = {
  AI: "text-red-700",
  REAL: "text-green-700",
  UNCERTAIN: "text-amber-700",
};

/** Colours the filled part of a <Progress>. */
export const verdictBar: Record<Verdict, string> = {
  AI: "*:data-[slot=progress-indicator]:bg-red-600",
  REAL: "*:data-[slot=progress-indicator]:bg-green-600",
  UNCERTAIN: "*:data-[slot=progress-indicator]:bg-amber-500",
};

export function aiPercent(aiScore: number): number {
  return Math.round(aiScore * 100);
}

export function formatDate(date: Date): string {
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}
