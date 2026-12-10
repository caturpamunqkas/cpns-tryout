import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/db";
import { err, withAuth } from "@/lib/api";
import { GUIDES_DIR, safeMediaName, contentTypeFor } from "@/lib/media";

// Panduan PDF: wajib login (panduan tersedia untuk semua peserta login).
export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const name = safeMediaName(params.name ?? "");
  if (!name) return err("nama file tidak valid", 400);

  // hanya panduan yang visible
  const guide = await prisma.guideDoc.findFirst({ where: { filename: name, visible: true } });
  if (!guide) return err("File tidak ditemukan", 404);

  try {
    const buf = await readFile(join(GUIDES_DIR, name));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": contentTypeFor(name), "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return err("File tidak ditemukan", 404);
  }
});
