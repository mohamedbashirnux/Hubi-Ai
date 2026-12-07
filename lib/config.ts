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

  hive: {
    apiKey: process.env.HIVE_API_KEY || "",
    // "v3" (JSON + base64), "v2" (multipart upload) or "mock" (no API call, for local testing)
    mode: (process.env.HIVE_MODE || "v3") as "v3" | "v2" | "mock",
    url:
      process.env.HIVE_API_URL ||
      "https://api.thehive.ai/api/v3/hive/ai-generated-and-deepfake-content-detection",
    timeoutMs: num("HIVE_TIMEOUT_MS", 30000),
    costPerCall: num("HIVE_COST_PER_CALL", 0.006),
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
