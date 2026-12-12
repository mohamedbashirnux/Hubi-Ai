import "server-only";
import dns from "node:dns/promises";
import net from "node:net";
import { config } from "./config";

export type ImageType = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

export class CheckError extends Error {
  constructor(public code: ErrorCode, public status = 400) {
    super(code);
  }
}

export type ErrorCode =
  | "NO_FILE"
  | "BAD_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "BAD_URL"
  | "URL_FETCH_FAILED"
  | "LIMIT_REACHED"
  | "RATE_LIMITED"
  | "DETECTOR_DOWN"
  | "DETECTOR_QUOTA"
  | "IMAGE_REJECTED"
  | "UNAUTHORIZED"
  | "SERVER_ERROR";

/** Detect the real file type from magic bytes (ignores the file name/extension). */
export function sniffImageType(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export function validateImage(buf: Buffer): ImageType {
  if (buf.length === 0) throw new CheckError("NO_FILE");
  if (buf.length > config.maxUploadBytes) throw new CheckError("FILE_TOO_LARGE", 413);
  const type = sniffImageType(buf);
  if (!type) throw new CheckError("BAD_FILE_TYPE", 415);
  return type;
}

// ---------- Safe download of a user-supplied image URL (SSRF protection) ----------

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new CheckError("BAD_URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new CheckError("BAD_URL");
  if (url.username || url.password) throw new CheckError("BAD_URL");

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (addrs.length === 0 || addrs.some(isPrivateIp)) throw new CheckError("BAD_URL");
  return url;
}

/** Download an image from a public URL with size limit, timeout and redirect checks. */
export async function downloadImage(raw: string): Promise<Buffer> {
  let url = await assertPublicUrl(raw.trim());

  for (let redirects = 0; redirects <= 3; redirects++) {
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
        headers: { "User-Agent": "HubiBot/1.0", Accept: "image/*" },
      });
    } catch {
      throw new CheckError("URL_FETCH_FAILED");
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new CheckError("URL_FETCH_FAILED");
      url = await assertPublicUrl(new URL(loc, url).toString());
      continue;
    }
    if (!res.ok || !res.body) throw new CheckError("URL_FETCH_FAILED");

    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > config.maxUploadBytes) throw new CheckError("FILE_TOO_LARGE", 413);

    // Stream and stop as soon as we pass the size limit.
    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > config.maxUploadBytes) {
        await reader.cancel();
        throw new CheckError("FILE_TOO_LARGE", 413);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  throw new CheckError("URL_FETCH_FAILED");
}
