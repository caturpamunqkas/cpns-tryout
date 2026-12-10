# CPNS Tryout — Design System

## Stack keputusan (Des 2026)
**Full shadcn/ui.** Semua UI dibangun dari komponen `src/components/ui/*` (Base UI primitive + CVA + tailwind-merge): Card, Button, Badge, Input, Label, Alert, Dialog, Table, Progress, Skeleton, Separator. `src/theme.css` hanya berisi token (warna/radius/font) + utilitas `.num`; tidak ada kelas komponen lagi. Token dipetakan ke Tailwind di `src/app/globals.css` (`@theme inline`): `bg-primary`, `text-muted-foreground`, `bg-twk/tiu/tkp`, `bg-ok-soft`, `text-warn`, dll. Ikon: Lucide 16px monochrome. Halaman baru wajib memakai komponen ini, bukan div/kelas ad-hoc.

## Direction
"Ruang ujian resmi yang ramah" — tegas, hierarki jelas, tidak gadis. Light theme, warna solid (tanpa gradien), one accent (#118eea) + identitas warna subtes sebagai satu-satunya penggunaan warna lain.

## Depth
Subtle shadows + border rgba rendah (bukan border solid). Input lebih gelap dari surface (inset). Sidebar = canvas dengan border halus, bukan warna terpisah.

## Typography
Plus Jakarta Sans (typeface desainer Indonesia — signature domain). Ratio ~1.25 dari base 14px.
- KPI label: 11px / 600 / uppercase / tracking 0.08em / text-3
- KPI value: 28px / 600 / tabular-nums
- Body: 14px · Meta: 12-13px / text-3
- Heading: weight + tracking negatif, bukan ukuran besar

## Color
- Ground #f4f6fa · surface #fff · raised #edf1f7 (satu hue, hanya lightness)
- Ink 4 level: #1a2438 / #4a5875 / #7b8aa5 / #a5b1c5
- Accent #118eea (satu primary action per view)
- Subtes: TWK #118eea · TIU #7c3aed · TKP #16a34a (+ soft tint)
- Border rgba(26,36,56,0.08), strong 0.14, focus ring 3px rgba(17,142,234,0.25)

## Spacing
Base 4px. Card pad 20px. Density: workbench-tight (12-16px control zones).

## Radius scale
Control 8 · Card 12 · Modal 16 · Chip pill.

## Component patterns
- Button primary: min-height 40 · radius 8 · 14px/600 · shadow 1px biru · press scale(0.97)
- Card: border rgba + layered shadow `0 0 0 1px rgba(26,36,56,.03), 0 1px 2px rgba(26,36,56,.05)`
- KPI strip: satu strip terbagi border, label di atas nilai, top-bar 3px warna identitas
- Kartu tryout: top-bar 3px accent + lift translateY(-2px) saat hover
- Subtes chip: solid per subtes, dipakai konsisten di katalog/runner/result
- Shell: sidebar canvas 232px + topbar 56px canvas; nav aktif = pill accent solid; min-height link 40

## Motion
Durasi 140-180ms, ease-out cubic-bezier(0.23,1,0.32,1), hanya transform/opacity, hormati prefers-reduced-motion. Tanpa animasi di action berulang.

## Signature
GARIS PASSING — setiap skor membawa garis passing grade (65/80/166) sebagai penanda vertikal DI DALAM bar-nya; delta "↑/↓ N di atas/bawah passing" (hijau/amber) di samping angka. Muncul di ScoreBars (result). Akan diterapkan juga ke graph.
Identitas warna subtes (TWK/TIU/TKP) mengikuti di katalog → runner (badge + opsi jawaban selected) → result (bar). Timer runner: display 28/600 tabular-nums, focal halaman.
Nilai akhir result: hero panel biru dengan label tracked "NILAI AKHIR · BOBOT TWK 30 · TIU 40 · TKP 30" + angka 34/600.
