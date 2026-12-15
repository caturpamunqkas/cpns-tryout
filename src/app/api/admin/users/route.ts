import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { randomBytes } from "node:crypto";

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 10;

  const planParam = (url.searchParams.get("plan") ?? "all").toLowerCase();
  const q = (url.searchParams.get("q") ?? "").trim();

  // Master paket dinamis (diatur admin di /admin/packages).
  const allPackages = await prisma.package.findMany({
    orderBy: [{ sortOrder: "asc" }, { quota: "asc" }, { id: "asc" }],
    select: { code: true, name: true, quota: true, active: true },
  });
  const activePackages = allPackages.filter((p) => p.active);

  const where: Prisma.UserWhereInput = { role: "PESERTA" };
  if (q) {
    where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
  }
  if (planParam === "none") {
    where.packages = { none: { active: true } };
  } else if (planParam !== "all") {
    where.packages = { some: { active: true, package: { code: planParam } } };
  }

  const [total, users, allCount, noneCount, ...pkgCounts] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      include: { packages: { include: { package: true } } },
    }),
    prisma.user.count({ where: { role: "PESERTA" } }),
    prisma.user.count({ where: { role: "PESERTA", packages: { none: { active: true } } } }),
    ...activePackages.map((p) =>
      prisma.user.count({
        where: { role: "PESERTA", packages: { some: { active: true, package: { code: p.code } } } },
      })
    ),
  ]);

  const byCode: Record<string, number> = {};
  activePackages.forEach((p, i) => {
    byCode[p.code] = pkgCounts[i] ?? 0;
  });

  return json({
    total,
    page,
    perPage,
    counts: {
      all: allCount,
      none: noneCount,
      byCode,
    },
    packages: activePackages,
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      createdAt: u.createdAt,
      packages: u.packages
        .filter((p) => p.active)
        .map((p) => ({
          id: p.id,
          code: p.package.code,
          name: p.package.name,
          quotaRemaining: p.quotaRemaining,
          expiresAt: p.expiresAt,
        })),
    })),
  });
});

export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Email tidak valid", 400);
  if (!name) return err("Nama wajib diisi", 400);
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return err("Email sudah terdaftar", 409);

  const tempPassword = randomBytes(6).toString("base64url");
  const user = await prisma.user.create({
    data: { email, name, passwordHash: await hashPassword(tempPassword), role: "PESERTA" },
  });
  return json({ id: user.id, email: user.email, tempPassword }, 201);
});
