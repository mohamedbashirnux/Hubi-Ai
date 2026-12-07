import fs from "node:fs/promises";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { uploadPath } from "@/lib/config";

// Serves an uploaded image by its ImageCheck id (an unguessable cuid),
// so shared result links can show the image.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/image/[id]">) {
  const { id } = await ctx.params;
  const check = await prisma.imageCheck.findUnique({
    where: { id },
    select: { filePath: true, mimeType: true },
  });
  if (!check) return new Response("Not found", { status: 404 });

  try {
    const data = await fs.readFile(uploadPath(check.filePath));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": check.mimeType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
