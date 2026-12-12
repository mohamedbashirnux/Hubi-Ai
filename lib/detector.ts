import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { config } from "./config";
import { CheckError, type ImageType } from "./image";

export type Detection = {
  aiScore: number; // 0..1
  generator: string | null;
  raw: Prisma.InputJsonValue;
};

const SIGHTENGINE_URL = "https://api.sightengine.com/1.0/check.json";

const GENERATOR_LABELS: Record<string, string> = {
  dalle: "DALL·E",
  gan: "GAN model",
  gpt: "ChatGPT (GPT Image)",
  imagen: "Google Imagen",
  firefly: "Adobe Firefly",
  hidream: "HiDream",
  mai: "Microsoft MAI",
  stable_diffusion: "Stable Diffusion",
  z_image: "Z-Image",
};

function generatorLabel(key: string): string {
  return GENERATOR_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// https://sightengine.com/docs/ai-generated-image-detection
const successSchema = z.object({
  status: z.literal("success"),
  type: z.object({
    ai_generated: z.number().min(0).max(1),
    ai_generators: z.record(z.string(), z.number()).optional(),
  }),
});

// https://sightengine.com/docs/api-error-codes-and-responses
const failureSchema = z.object({
  status: z.literal("failure"),
  error: z.object({ type: z.string(), code: z.number(), message: z.string() }),
});

function parseDetection(body: unknown): Detection | null {
  const parsed = successSchema.safeParse(body);
  if (!parsed.success) return null;
  const { ai_generated: aiScore, ai_generators = {} } = parsed.data.type;

  // Only name a tool when the image is probably AI and one tool clearly stands out.
  const [best] = Object.entries(ai_generators)
    .filter(([key]) => key !== "other")
    .sort((a, b) => b[1] - a[1]);
  const generator = aiScore >= 0.5 && best && best[1] >= 0.5 ? generatorLabel(best[0]) : null;

  return { aiScore, generator, raw: body as Prisma.InputJsonValue };
}

/** Fake score based on the bytes, so the same image always gives the same result. No network. */
function mockDetection(buf: Buffer): Detection {
  const score = (buf.reduce((a, b) => (a + b) % 1000, 0) % 100) / 100;
  return {
    aiScore: score,
    generator: score >= 0.7 ? "Midjourney" : null,
    raw: { mock: true, type: { ai_generated: score } },
  };
}

/** True for results saved while DETECTOR=mock. Their score is made up. */
export function isMockResult(raw: Prisma.JsonValue): boolean {
  return !!raw && typeof raw === "object" && !Array.isArray(raw) && raw.mock === true;
}

/** Ask the detection service how likely it is that AI made this image. The file itself is sent, so this works on localhost. */
export async function detect(buf: Buffer, type: ImageType): Promise<Detection> {
  const { provider, apiUser, apiSecret, timeoutMs } = config.detector;
  if (provider === "mock") return mockDetection(buf);

  if (!apiUser || !apiSecret) {
    console.error("[detector] SIGHTENGINE_API_USER or SIGHTENGINE_API_SECRET is missing in .env");
    throw new CheckError("DETECTOR_DOWN", 503);
  }

  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.append("media", new Blob([new Uint8Array(buf)], { type: type.mime }), `image.${type.ext}`);
    form.append("models", "genai");
    form.append("api_user", apiUser);
    form.append("api_secret", apiSecret);

    let status: number;
    let body: unknown;
    try {
      const res = await fetch(SIGHTENGINE_URL, { method: "POST", body: form, signal: AbortSignal.timeout(timeoutMs) });
      status = res.status;
      body = await res.json();
    } catch (e) {
      console.error("[detector] request failed:", e);
      throw new CheckError("DETECTOR_DOWN", 503);
    }

    const detection = parseDetection(body);
    if (detection) return detection;

    const failure = failureSchema.safeParse(body);
    const error = failure.success ? failure.data.error : null;

    // 33 = too many requests per second (the free plan allows 1). Wait and try again.
    if (error?.code === 33 && attempt < 3) {
      await sleep(1100 * attempt);
      continue;
    }

    // Logged on the server only, never sent to the browser.
    console.error(
      `[detector] HTTP ${status}:`,
      error ? `${error.type} (code ${error.code}): ${error.message}` : "unexpected response",
    );
    // 30 = plan limit used up, 32 = free plan daily limit used up
    if (error?.code === 30 || error?.code === 32) throw new CheckError("DETECTOR_QUOTA", 503);
    if (error?.type === "media_error") throw new CheckError("IMAGE_REJECTED", 422);
    throw new CheckError("DETECTOR_DOWN", 502);
  }
}
