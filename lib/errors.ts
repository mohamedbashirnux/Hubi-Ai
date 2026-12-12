import type { ErrorCode } from "./image";

/** Text shown for each error code returned by /api/check. Safe to import in client components. */
export function errorMessage(code: ErrorCode | "NETWORK", opts: { maxMb: number; limit: number }): string {
  switch (code) {
    case "NO_FILE":
      return "Choose an image first.";
    case "BAD_FILE_TYPE":
      return "That file isn't a supported image. Use JPG, PNG or WEBP.";
    case "FILE_TOO_LARGE":
      return `That image is too large. The limit is ${opts.maxMb} MB.`;
    case "BAD_URL":
      return "That link isn't valid.";
    case "URL_FETCH_FAILED":
      return "Couldn't download the image from that link. Try uploading it instead.";
    case "LIMIT_REACHED":
      return `You've used all ${opts.limit} checks for today. Try again tomorrow.`;
    case "RATE_LIMITED":
      return "Too many requests. Wait a few minutes and try again.";
    case "DETECTOR_DOWN":
      return "The detection service isn't available right now. Try again later.";
    case "DETECTOR_QUOTA":
      return "Hubi has used up its checks for now. Try again tomorrow.";
    case "IMAGE_REJECTED":
      return "The detection service couldn't read this image. Try a larger copy or a different format.";
    case "UNAUTHORIZED":
      return "Log in to continue.";
    case "NETWORK":
      return "Connection lost. Check your internet and try again.";
    default:
      return "Something went wrong. Try again.";
  }
}
