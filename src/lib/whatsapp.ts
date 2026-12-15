import { prisma } from "@/lib/db";

const DEFAULT_NUMBER = "6281234567890";
const KEY = "whatsapp_number";

/**
 * Normalisasi nomor WA ke format internasional tanpa "+" (mis. 6281234567890).
 * Menerima: 0812-3456-7890, +62 812 3456 7890, 62812..., (0812) 3456 7890.
 * Return null bila tidak valid.
 */
export function normalizeWaNumber(raw: string): string | null {
  let digits = raw.replace(/[^\d+]/g, "").replace(/\+/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (!/^62\d{7,13}$/.test(digits)) return null;
  return digits;
}

/** Bentuk URL wa.me dari nomor + pesan opsional. */
export function buildWhatsAppUrl(number: string, message?: string): string {
  const base = `https://wa.me/${number}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

// Cache singkat agar tidak query DB di setiap render komponen server.
let cache: { at: number; number: string } | null = null;
const TTL = 30_000;

/** Nomor WA admin dari DB (fallback env lalu default). */
export async function getWhatsAppNumber(): Promise<string> {
  if (cache && Date.now() - cache.at < TTL) return cache.number;

  let number = "";
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
    if (row?.value) number = normalizeWaNumber(row.value) ?? "";
  } catch {
    // DB belum siap (mis. saat build/prerender) -> pakai fallback
  }
  if (!number && process.env.NEXT_PUBLIC_WHATSAPP_NUMBER) {
    number = normalizeWaNumber(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER) ?? "";
  }
  if (!number) number = DEFAULT_NUMBER;

  cache = { at: Date.now(), number };
  return number;
}

/** URL WhatsApp siap pakai untuk pesan tertentu (dibaca dari pengaturan admin). */
export async function getWhatsAppUrl(message?: string): Promise<string> {
  const number = await getWhatsAppNumber();
  return buildWhatsAppUrl(number, message);
}

/** Simpan nomor baru; return nomor ternormalisasi. */
export async function setWhatsAppNumber(raw: string): Promise<string | null> {
  const number = normalizeWaNumber(raw);
  if (!number) return null;
  await prisma.appSetting.upsert({
    where: { key: KEY },
    update: { value: number },
    create: { key: KEY, value: number },
  });
  cache = { at: Date.now(), number };
  return number;
}
