/** "Rp 29.900" — atau "Gratis" bila 0. */
export function formatRupiah(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "Gratis";
  return `Rp ${Math.round(n).toLocaleString("id-ID")}`;
}
