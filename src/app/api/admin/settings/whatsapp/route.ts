import { json, err, withAuth } from "@/lib/api";
import { getWhatsAppNumber, normalizeWaNumber, setWhatsAppNumber } from "@/lib/whatsapp";

/** GET — nomor WA admin aktif. */
export const GET = withAuth("ADMIN", async () => {
  const number = await getWhatsAppNumber();
  return json({ number });
});

/** PUT — simpan nomor WA admin baru. */
export const PUT = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const raw = typeof body?.number === "string" ? body.number.trim() : "";
  if (!raw) return err("Nomor WhatsApp wajib diisi", 400);

  const normalized = normalizeWaNumber(raw);
  if (!normalized) {
    return err("Nomor tidak valid. Contoh: 081234567890 atau +62 812-3456-7890", 400);
  }

  const saved = await setWhatsAppNumber(normalized);
  if (!saved) return err("Gagal menyimpan nomor", 500);
  return json({ number: saved });
});
