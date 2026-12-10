import { join } from "node:path";

// Media disimpan DI LUAR public/ agar tidak di-serve statis tanpa auth.
export const MEDIA_ROOT = join(process.cwd(), "storage", "media");
export const QUESTIONS_DIR = join(MEDIA_ROOT, "questions");
export const GUIDES_DIR = join(MEDIA_ROOT, "guides");

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

/** Sanitasi nama file: hanya basename, tolak path traversal. */
export function safeMediaName(name: string): string | null {
  if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) return null;
  return name;
}

export function contentTypeFor(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}
