import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const GUIDES_DIR = join(process.cwd(), "public", "media", "guides");
const MAX_SIZE = 25 * 1024 * 1024;

export const GET = withAuth("ADMIN", async () => {
  const guides = await prisma.guideDoc.findMany({ orderBy: { uploadedAt: "desc" } });
  return json({ guides });
});

export const POST = withAuth("ADMIN", async (req) => {
  const form = await req.formData().catch(() => null);
  if (!form) return err("Harus multipart", 400);
  const file = form.get("file");
  const title = typeof form.get("title") === "string" ? (form.get("title") as string).trim() : "";
  if (!(file instanceof File) || !title) return err("file dan title wajib", 400);
  if (file.size > MAX_SIZE) return err("Ukuran maksimal 25 MB", 400);
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return err("Hanya file PDF", 400);

  await mkdir(GUIDES_DIR, { recursive: true });
  const filename = `${randomBytes(8).toString("hex")}-${file.name}`;
  await writeFile(join(GUIDES_DIR, filename), Buffer.from(await file.arrayBuffer()));

  const doc = await prisma.guideDoc.create({ data: { title, filename, sizeBytes: file.size } });
  return json({ id: doc.id, title: doc.title }, 201);
});
