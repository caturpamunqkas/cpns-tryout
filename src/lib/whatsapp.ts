const DEFAULT_WHATSAPP_URL = "https://wa.me/6281234567890";

export function getWhatsAppUrl(message?: string): string {
  const base = process.env.NEXT_PUBLIC_WHATSAPP_URL?.trim() || DEFAULT_WHATSAPP_URL;
  if (!message) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}text=${encodeURIComponent(message)}`;
}
