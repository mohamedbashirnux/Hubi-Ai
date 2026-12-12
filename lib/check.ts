import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import { Prisma, type Verdict } from "@prisma/client";
import { prisma } from "./prisma";
import { config, startOfToday, uploadPath } from "./config";
import { CheckError, validateImage } from "./image";
import { detect, isMockResult } from "./detector";

export function verdictFor(aiScore: number): Verdict {
  if (aiScore >= config.verdictAiThreshold) return "AI";
  if (aiScore <= config.verdictRealThreshold) return "REAL";
  return "UNCERTAIN";
}

/** Checks the user did today that needed a new detection (saved results are free). */
export async function countBillableChecksToday(userId: string): Promise<number> {
  return prisma.userCheck.count({
    where: { userId, fromCache: false, createdAt: { gte: startOfToday() } },
  });
}

/**
 * Full detection flow. Returns the ImageCheck id (used in the result URL).
 * 1. validate real file type + size
 * 2. SHA-256 -> if known, return saved result (no API call, no limit)
 * 3. else check daily limit, run the detector, save file as <hash>.<ext>, save result
 */
export async function runCheck(userId: string, buf: Buffer): Promise<{ imageCheckId: string; fromCache: boolean }> {
  const type = validateImage(buf);
  const imageHash = crypto.createHash("sha256").update(buf).digest("hex");

  const existing = await prisma.imageCheck.findUnique({
    where: { imageHash },
    select: { id: true, rawResponse: true },
  });
  // A made-up test result must never be reused once real detection is on: check the image again.
  const isStale = !!existing && config.detector.provider !== "mock" && isMockResult(existing.rawResponse);
  if (existing && !isStale) {
    await prisma.userCheck.create({ data: { userId, imageCheckId: existing.id, fromCache: true } });
    return { imageCheckId: existing.id, fromCache: true };
  }

  if ((await countBillableChecksToday(userId)) >= config.dailyCheckLimit) {
    throw new CheckError("LIMIT_REACHED", 429);
  }

  const detection = await detect(buf, type);

  const fileName = `${imageHash}.${type.ext}`;
  await fs.mkdir(/*turbopackIgnore: true*/ config.uploadDir, { recursive: true });
  await fs.writeFile(uploadPath(fileName), buf);

  const result = {
    aiScore: detection.aiScore,
    verdict: verdictFor(detection.aiScore),
    generator: detection.generator,
    rawResponse: detection.raw,
    userChecks: { create: { userId, fromCache: false } },
  };

  if (existing) {
    await prisma.imageCheck.update({ where: { id: existing.id }, data: { ...result, createdAt: new Date() } });
    return { imageCheckId: existing.id, fromCache: false };
  }

  try {
    const imageCheck = await prisma.imageCheck.create({
      data: { imageHash, filePath: fileName, mimeType: type.mime, ...result },
    });
    return { imageCheckId: imageCheck.id, fromCache: false };
  } catch (e) {
    // Two people uploaded the same new image at the same moment: use the saved one.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const saved = await prisma.imageCheck.findUniqueOrThrow({ where: { imageHash } });
      await prisma.userCheck.create({ data: { userId, imageCheckId: saved.id, fromCache: false } });
      return { imageCheckId: saved.id, fromCache: false };
    }
    throw e;
  }
}
