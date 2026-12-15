import { json } from "@/lib/api";
import { getWhatsAppNumber } from "@/lib/whatsapp";

/** Nomor WA admin publik (untuk komponen client yang butuh tautan WhatsApp). */
export async function GET() {
  const number = await getWhatsAppNumber();
  return json({ number, url: `https://wa.me/${number}` });
}
