import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/db";
import { err, withAuth } from "@/lib/api";
import { canUseFeature } from "@/lib/gating";
import { QUESTIONS_DIR, safeMediaName, contentTypeFor } from "@/lib/media";

// Gambar soal: wajib login + paket dengan fitur answer_key (konten soal berbayar).
export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const name = safeMediaName(params.name ?? "");
  if (!name) return err("nama file tidak valid", 400);

  const allowed = await canUseFeature(prisma, session.uid, "answer_key");
  if (!allowed) return err("Akses ditolak", 403);

  try {
    const buf = await readFile(join(QUESTIONS_DIR, name));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": contentTypeFor(name), "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return err("File tidak ditemukan", 404);
  }
});
