# Deploy CPNS Tryout

Server: `192.168.100.70:3450` (LAN). Dev VPS ini.

## Env (`.env.production`)

```
DATABASE_URL="file:./dev.db"
AUTH_SECRET="<random 32+ char>"
SEED_ADMIN_PASSWORD="<admin password>"
AI_BASE_URL="https://api.openai.com/v1"   # atau endpoint OpenAI-compatible lain
AI_API_KEY="<key>"
AI_MODEL="gpt-4o-mini"
```

## Install

```bash
cd /root/project/cpns-tryout
npm run build                        # sudah ada .next/
cp deploy/cpns-tryout.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now cpns-tryout
ss -tlnp | grep 3450                 # verifikasi bind ke LAN IP
```

## Alur admin

1. Login `/login` dengan akun admin (dari seed).
2. **Bank Soal** → import CSV + ZIP gambar (template di `docs/templates/questions-template.csv`).
3. **Tryout** → buat/publish tryout (config default TWK 30/TIU 35/TKP 45).
4. **Panduan PDF** → upload kisi-kisi.
5. **Peserta** → buat akun + aktivasi paket (lite 10 / basic 20 / pro 50).

Peserta login di `/login`, lalu kerja tryout di `/app`.
