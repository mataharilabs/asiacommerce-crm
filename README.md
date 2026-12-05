# AsiaCommerce CRM

Omnichannel CRM internal AsiaCommerce — satu inbox untuk semua chat pelanggan,
mulai dari WhatsApp. Lihat [`docs/BRIEF.md`](docs/BRIEF.md) untuk spesifikasi lengkap.

> **Catatan arsitektur.** Brief awal menetapkan backend Laravel/PHP di Vercel
> lewat runtime komunitas `vercel-php`. Runtime itu ternyata gagal menjalankan
> PHP apa pun di Vercel (`FUNCTION_INVOCATION_FAILED`), jadi atas keputusan
> pemilik produk backend ditulis ulang sebagai **Next.js (TypeScript)** yang
> berjalan native di Vercel. Kode Laravel lama tetap ada di git history.

## Stack

| Lapisan   | Pilihan                                             |
| --------- | --------------------------------------------------- |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript     |
| UI        | Mantine 9 (mode gelap/terang, responsif)            |
| Database  | PostgreSQL di Neon + Drizzle ORM                     |
| Auth      | Sesi cookie bertanda-tangan (jose) + bcrypt         |
| Antrian   | Upstash QStash (HTTP jobs, signature-verified)      |
| Realtime  | Pusher (private channel per tim & percakapan)       |
| Scheduler | Vercel Cron                                         |
| Hosting   | Vercel (frontend + API route handlers)              |

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # lalu isi DB_URL, DB_URL_DIRECT (Neon), AUTH_SECRET, dst.
npm run db:push              # sinkronkan skema ke database (koneksi langsung)
npm run db:seed              # 2 tim, 1 admin, 7 label
npm run dev                  # http://localhost:3000
```

Login awal: `admin@asiacommerce.net` / `password`.

## Perintah

| Perintah            | Fungsi                                               |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Server pengembangan                                  |
| `npm run build`     | Build produksi                                       |
| `npm run lint`      | ESLint                                               |
| `npm run typecheck` | `tsc --noEmit`                                       |
| `npm run test`      | Vitest (butuh database; lihat `.env.test`)           |
| `npm run db:push`   | Sinkron skema Drizzle ke DB (koneksi langsung)       |
| `npm run db:seed`   | Seed data awal                                       |

## Struktur

| Path                 | Isi                                                      |
| -------------------- | -------------------------------------------------------- |
| `src/app`            | App Router: halaman SPA + route handler `/api/*`         |
| `src/db`             | Skema Drizzle + klien (neon-http / node-postgres)        |
| `src/lib`            | Auth, sesi, policy tim, QStash jobs, Pusher              |
| `src/components`     | Komponen UI (AppShell, dll.)                             |
| `scripts/`           | Seed database                                            |
| `tests/`             | Vitest (policy, QStash, cron, health, broadcasting)      |
| `docs/`              | Brief & prototipe                                        |

## Environment

Semua kunci ada di [`.env.example`](.env.example). Untuk Vercel, set di project
Environment Variables. `DB_URL` memakai koneksi **pooled** Neon (runtime),
`DB_URL_DIRECT` koneksi **langsung** (migrasi/seed).
