import "server-only";
import { config } from "./config";
import { CheckError, type ImageType } from "./image";

export type HiveResult = {
  aiScore: number; // 0..1
  generator: string | null;
  raw: unknown;
};

type ClassScore = { class: string; score: number };

// Classes that are not "which generator made it".
const NON_GENERATOR = new Set([
  "ai_generated",
  "not_ai_generated",
  "none",
  "inconclusive",
  "inconclusive_video",
  "deepfake",
  "not_deepfake",
]);

const GENERATOR_LABELS: Record<string, string> = {
  midjourney: "Midjourney",
  stablediffusion: "Stable Diffusion",
  stablediffusionxl: "Stable Diffusion XL",
  stable_diffusion: "Stable Diffusion",
  dalle: "DALL·E",
  flux: "Flux",
  imagen: "Google Imagen",
  imagen4: "Google Imagen 4",
  gemini: "Google Gemini",
  grok: "Grok",
  "4o": "ChatGPT (GPT-4o)",
  gpt4o: "ChatGPT (GPT-4o)",
  ideogram: "Ideogram",
  firefly: "Adobe Firefly",
  leonardo: "Leonardo AI",
  sora: "Sora",
  other_image_generators: "Other AI generator",
};

function prettyGenerator(cls: string): string {
  return (
    GENERATOR_LABELS[cls.toLowerCase()] ??
    cls.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

/** Find every [{class, score}] list anywhere in the response (works for v2 and v3 shapes). */
function collectClasses(node: unknown, out: ClassScore[] = []): ClassScore[] {
  if (Array.isArray(node)) {
    for (const item of node) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as ClassScore).class === "string" &&
        typeof (item as ClassScore).score === "number"
      ) {
        out.push(item as ClassScore);
      } else {
        collectClasses(item, out);
      }
    }
  } else if (node && typeof node === "object") {
    for (const v of Object.values(node)) collectClasses(v, out);
  }
  return out;
}

export function parseHiveResponse(raw: unknown): HiveResult {
  const classes = collectClasses(raw);
  const ai = classes.find((c) => c.class === "ai_generated");
  if (!ai) throw new CheckError("HIVE_DOWN", 502);

  const best = classes
    .filter((c) => !NON_GENERATOR.has(c.class))
    .sort((a, b) => b.score - a.score)[0];

  // Only name a generator when the image is likely AI and Hive is fairly confident.
  const generator = ai.score >= 0.5 && best && best.score >= 0.5 ? prettyGenerator(best.class) : null;

  return { aiScore: Math.min(1, Math.max(0, ai.score)), generator, raw };
}

/**
 * Send the image bytes directly to Hive (no public URL needed, so it works on localhost).
 * - v3: JSON body with base64 image, "Authorization: Bearer <key>"
 * - v2: multipart upload (field "media") to the sync task API, "Authorization: token <key>"
 * - mock: fake result, no network (for testing the app without a key)
 */
export async function detectWithHive(buf: Buffer, type: ImageType): Promise<HiveResult> {
  const { mode, apiKey, url, timeoutMs } = config.hive;

  if (mode === "mock") {
    // Deterministic fake score based on the bytes, so the same image gives the same result.
    const score = (buf.reduce((a, b) => (a + b) % 1000, 0) % 100) / 100;
    const raw = {
      mock: true,
      output: [{ classes: [
        { class: "ai_generated", score },
        { class: "not_ai_generated", score: 1 - score },
        { class: "midjourney", score: score > 0.7 ? 0.8 : 0.1 },
      ] }],
    };
    return parseHiveResponse(raw);
  }

  if (!apiKey) throw new CheckError("HIVE_DOWN", 503);

  let res: Response;
  try {
    if (mode === "v2") {
      const form = new FormData();
      form.append("media", new Blob([new Uint8Array(buf)], { type: type.mime }), `image.${type.ext}`);
      res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `token ${apiKey}`, Accept: "application/json" },
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } else {
      res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ input: [{ media_base64: buf.toString("base64") }] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    }
  } catch (e) {
    console.error("[hive] network error:", e);
    throw new CheckError("HIVE_DOWN", 503);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Logged on the server only (never sent to the browser).
    console.error(`[hive] HTTP ${res.status}: ${body.slice(0, 500)}`);
    throw new CheckError("HIVE_DOWN", 502);
  }

  const raw = await res.json().catch(() => null);
  return parseHiveResponse(raw);
}
