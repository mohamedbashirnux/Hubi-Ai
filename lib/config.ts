import "server-only";
import path from "node:path";

function num(name: string, fallback: number): number {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** All runtime settings come from .env so moving to a VPS only means changing .env. */
export const config = {
  dailyCheckLimit: num("DAILY_CHECK_LIMIT", 10),
  maxUploadBytes: num("MAX_UPLOAD_MB", 10) * 1024 * 1024,
  // Absolute, or relative to the project root.
  uploadDir: path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "uploads"),
  // Hours ahead of UTC used to decide when "today" starts for daily limits (Somalia = 3).
  dayStartUtcOffsetHours: num("DAY_START_UTC_OFFSET_HOURS", 3),

  verdictAiThreshold: num("VERDICT_AI_THRESHOLD", 0.7),
  verdictRealThreshold: num("VERDICT_REAL_THRESHOLD", 0.3),

  detector: {
    // "sightengine" = real checks, "mock" = made-up scores without any API call (for local testing)
    provider: process.env.DETECTOR === "mock" ? "mock" : "sightengine",
    apiUser: process.env.SIGHTENGINE_API_USER || "",
    apiSecret: process.env.SIGHTENGINE_API_SECRET || "",
    timeoutMs: num("DETECTOR_TIMEOUT_MS", 30000),
    // One check is 5 Sightengine operations at $0.002 each. Free while inside the free plan.
    costPerCheck: num("DETECTOR_COST_PER_CHECK", 0.01),
  },

  rateLimit: {
    loginPerWindow: num("RATE_LIMIT_LOGIN", 10),
    uploadPerWindow: num("RATE_LIMIT_UPLOAD", 20),
    windowMs: num("RATE_LIMIT_WINDOW_SECONDS", 600) * 1000,
  },
};

/** Start of the current "day" (as a UTC Date) using the configured offset. */
export function startOfToday(): Date {
  const offsetMs = config.dayStartUtcOffsetHours * 3600_000;
  const local = new Date(Date.now() + offsetMs);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - offsetMs);
}

/** Absolute path of a file inside the upload folder (basename only: no path traversal). */
export function uploadPath(fileName: string): string {
  return path.join(/*turbopackIgnore: true*/ config.uploadDir, path.basename(fileName));
}
