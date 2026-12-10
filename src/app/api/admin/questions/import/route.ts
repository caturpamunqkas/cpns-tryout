import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { importQuestions } from "@/lib/csv-import";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import JSZip from "jszip";

const MEDIA_DIR = join(process.cwd(), "public", "media", "questions");

export const POST = withAuth("ADMIN", async (req) => {
  const form = await req.formData().catch(() => null);
  if (!form) return err("Harus multipart (csv + zip)", 400);
  const csvFile = form.get("csv");
  const zipFile = form.get("zip");
  if (!(csvFile instanceof File) || typeof csvFile.text !== "function") return err("csv wajib", 400);
  const csv = await csvFile.text();

  await mkdir(MEDIA_DIR, { recursive: true });

  if (zipFile instanceof File) {
    const buf = Buffer.from(await zipFile.arrayBuffer());
    const zip = await JSZip.loadAsync(buf);
    const entries = Object.values(zip.files).filter((f) => !f.dir);
    for (const f of entries) {
      const name = f.name.split("/").pop() ?? f.name;
      if (!name) continue;
      const data = await f.async("nodebuffer");
      await writeFile(join(MEDIA_DIR, name), data);
    }
  }

  const result = await importQuestions(prisma, csv, MEDIA_DIR);
  return json(result);
});
