import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/session";
import { config } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { CheckError, downloadImage, type ErrorCode } from "@/lib/image";
import { runCheck } from "@/lib/check";

function fail(code: ErrorCode, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: code, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return fail("UNAUTHORIZED", 401);

  const ip = await clientIp();
  const { uploadPerWindow, windowMs } = config.rateLimit;
  const byUser = rateLimit(`upload:user:${user.id}`, uploadPerWindow, windowMs);
  const byIp = rateLimit(`upload:ip:${ip}`, uploadPerWindow * 3, windowMs);
  if (!byUser.ok || !byIp.ok) {
    return fail("RATE_LIMITED", 429, { retryAfter: Math.max(byUser.retryAfterSec, byIp.retryAfterSec) });
  }

  // Reject obviously oversized bodies before reading them (1 MB slack for form overhead).
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > config.maxUploadBytes + 1024 * 1024) return fail("FILE_TOO_LARGE", 413);

  try {
    const form = await req.formData();
    const file = form.get("file");
    const url = form.get("url");

    let buf: Buffer;
    if (file instanceof File && file.size > 0) {
      if (file.size > config.maxUploadBytes) throw new CheckError("FILE_TOO_LARGE", 413);
      buf = Buffer.from(await file.arrayBuffer());
    } else if (typeof url === "string" && url.trim()) {
      buf = await downloadImage(url);
    } else {
      throw new CheckError("NO_FILE");
    }

    const result = await runCheck(user.id, buf);
    return NextResponse.json({ id: result.imageCheckId, fromCache: result.fromCache });
  } catch (e) {
    if (e instanceof CheckError) return fail(e.code, e.status);
    console.error("[check] unexpected error:", e);
    return fail("SERVER_ERROR", 500);
  }
}
