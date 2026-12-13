import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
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

// Addresses that are not on the public internet. Links must never reach other services on the server.
const blocked = new net.BlockList();
for (const [subnet, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(subnet, prefix, "ipv4"); // also matches IPv4-mapped IPv6, e.g. ::ffff:7f00:1
}

const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
// Ranges inside 2000::/3 that can carry an IPv4 address (Teredo, 6to4).
blocked.addSubnet("2001::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");

function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  return net.isIPv6(ip) && publicV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
}

function parsePublicUrl(raw: string, base?: URL): URL {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    throw new CheckError("BAD_URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new CheckError("BAD_URL");
  if (url.username || url.password) throw new CheckError("BAD_URL");

  // Host names are checked in publicLookup, but a plain IP address never gets there.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && !isPublicIp(host)) throw new CheckError("BAD_URL");
  return url;
}

/** DNS lookup used by the connection itself, so the address we check is the address we connect to. */
const publicLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "");
    if (addresses.length === 0 || !addresses.every((a) => isPublicIp(a.address))) {
      return callback(new CheckError("BAD_URL"), "");
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

function get(url: URL, signal: AbortSignal): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    (url.protocol === "https:" ? https : http)
      .get(url, { lookup: publicLookup, signal, headers: { "User-Agent": "HubiBot/1.0", Accept: "image/*" } }, resolve)
      .on("error", reject);
  });
}

/** Download an image from a public URL with size limit, timeout and redirect checks. */
export async function downloadImage(raw: string): Promise<Buffer> {
  let url = parsePublicUrl(raw.trim());
  const signal = AbortSignal.timeout(20000);

  try {
    for (let redirects = 0; redirects <= 3; redirects++) {
      const res = await get(url, signal);
      const status = res.statusCode ?? 0;

      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy();
        url = parsePublicUrl(res.headers.location, url);
        continue;
      }
      if (status !== 200) {
        res.destroy();
        break;
      }

      // Stream and stop as soon as we pass the size limit.
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const chunk of res as AsyncIterable<Buffer>) {
        total += chunk.length;
        if (total > config.maxUploadBytes) throw new CheckError("FILE_TOO_LARGE", 413);
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
  } catch (e) {
    if (e instanceof CheckError) throw e;
  }
  throw new CheckError("URL_FETCH_FAILED");
}
