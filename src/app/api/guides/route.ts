import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  const guides = await prisma.guideDoc.findMany({ where: { visible: true }, orderBy: { uploadedAt: "desc" } });
  return json({ guides });
}
