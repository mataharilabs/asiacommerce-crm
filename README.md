# AsiaCommerce CRM

Omnichannel CRM internal AsiaCommerce — satu inbox untuk semua chat pelanggan,
mulai dari WhatsApp. Lihat [`docs/BRIEF.md`](docs/BRIEF.md) untuk spesifikasi lengkap.

Monorepo:

| Folder      | Isi                                                              |
| ----------- | ---------------------------------------------------------------- |
| `backend/`  | API Laravel 13 (PHP 8.3+)                                        |
| `frontend/` | SPA React + Mantine + Vite (TypeScript)                          |
| `api/`      | Entrypoint `vercel-php` yang mem-boot backend untuk Vercel       |
| `scripts/`  | Skrip Node untuk verifikasi runtime (QStash, cron, health)       |
| `docs/`     | Brief & prototipe                                                |

> **Status: Fase 0 — Fondasi & uji Vercel.** Tujuannya membuktikan Laravel bisa
> jalan di Vercel dengan Neon, QStash, dan Pusher sebelum fitur dibangun. Fitur
> inbox dibangun mulai Fase 1a.

---

## Jalan lokal

Prasyarat: PHP 8.3+, Composer, Node 20+, dan Docker (untuk Postgres).

```bash
# 1. Database
docker compose up -d

# 2. Backend
cd backend
cp ../.env.example .env            # lalu sesuaikan DB_URL / DB_URL_DIRECT ke Postgres lokal
composer install
php artisan key:generate
php artisan migrate --seed          # migrasi + seed (2 tim, 1 admin, 7 label)
php artisan serve                   # http://localhost:8000

# 3. Frontend (terminal lain)
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

Login seed admin: **admin@asiacommerce.net** / **password** (lihat `DatabaseSeeder`).

---

## Deploy (Vercel)

Deploy terjadi otomatis: **push ke GitHub → Vercel build & deploy**. Branch
menghasilkan *preview deployment*, `main` menghasilkan *production*.

### Environment variables yang WAJIB diisi di Vercel

Isi di **Project → Settings → Environment Variables**. Nilai contoh di
[`.env.example`](.env.example). Minimum untuk Fase 0:

| Key | Dari | Catatan |
| --- | --- | --- |
| `APP_KEY` | `php artisan key:generate --show` | base64 |
| `APP_ENV` | `production` | |
| `APP_URL` | URL deployment Vercel | |
| `DB_URL` | Neon **pooled** | dipakai aplikasi |
| `DB_URL_DIRECT` | Neon **direct** | dipakai migrasi |
| `SESSION_DRIVER` | `array` | FS read-only |
| `CACHE_STORE` | `array` | |
| `LOG_CHANNEL` | `stderr` | |
| `APP_CONFIG_CACHE` … `VIEW_COMPILED_PATH` | `/tmp/...` | lihat `.env.example` |
| `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Upstash | |
| `JOBS_CALLBACK_URL` | URL deployment Vercel | QStash memanggil balik ke sini |
| `CRON_SECRET` | random (`openssl rand -hex 32`) | |
| `PUSHER_APP_ID/KEY/SECRET/CLUSTER` | Pusher | |
| `VITE_PUSHER_APP_KEY`, `VITE_PUSHER_APP_CLUSTER` | Pusher | dibaca saat build SPA |
| `SANCTUM_STATEFUL_DOMAINS`, `FRONTEND_URL` | domain Vercel | |

> ⚠️ **Catatan risiko (Fase 0).** `vercel-php` adalah runtime komunitas dan
> Vercel kini menyarankan container runtime untuk PHP. Jika preview gagal
> boot/timeout/konek DB, itu temuan sah Fase 0 (AC #6): backend pindah ke VPS,
> Vercel tetap host SPA. Lihat deskripsi PR Fase 0 untuk bukti & keputusan.

---

## Verifikasi acceptance criteria Fase 0

Dua grup. **Grup A** dibuktikan GitHub Actions (CI). **Grup B** dibuktikan di
preview Vercel setelah env terisi.

### Grup A — CI (otomatis saat push)

`.github/workflows/ci.yml` menjalankan: Pint, PHPStan level 6, Pest (dengan
Postgres + pgvector), ESLint, dan build frontend. Hijau = lulus. Termasuk:

- AC #5 — test policy: agen tim CS tidak bisa buka percakapan tim Sales.
- Verifikasi signature QStash & job sample gagal-lalu-sukses (unit/feature).
- Cron tanpa secret → 401.

### Grup B — runtime di preview Vercel

Jalankan dari mesin mana pun dengan Node:

```bash
# AC #4 — cron: dengan secret 200, tanpa secret 401
node scripts/verify-cron.mjs https://<preview>.vercel.app $CRON_SECRET

# AC #2 — QStash: enqueue job sample, amati gagal(1x) lalu sukses
node scripts/verify-qstash.mjs https://<preview>.vercel.app

# AC #1 — DB: login + baca/tulis Neon (pooled), migrasi via direct
node scripts/verify-health.mjs https://<preview>.vercel.app
```

- **AC #1** Migrasi dijalankan via `POST /api/cron/migrate` (koneksi direct) atau
  CI job `migrate`. Health endpoint membuktikan baca/tulis lewat koneksi pooled.
- **AC #3** Pusher: buka SPA `/system-check`, klik **Kirim ping**; event balik
  < 2 dtk dengan latency tampil.
- **AC #4** Vercel Cron (lihat `vercel.json`) memanggil `/api/cron/ping` tiap
  hari; cek log Vercel. Tanpa secret → 401.

Centang tiap AC + lampirkan bukti (screenshot/log) di deskripsi PR Fase 0.

---

## Perintah berguna

```bash
# Backend
cd backend
./vendor/bin/pint            # format
./vendor/bin/pint --test     # cek format (CI)
./vendor/bin/phpstan analyse # static analysis level 6
./vendor/bin/pest            # test

# Frontend
cd frontend
npm run lint
npm run build
```
