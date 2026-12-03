# Brief Claude Code: Omnichannel CRM AsiaCommerce

Dec 3, 2026 · @AsiaCommerce

## Cara pakai brief ini

Brief ini adalah instruksi kerja untuk Claude Code: bangun CRM omnichannel internal AsiaCommerce, mulai dari inbox WhatsApp, dalam 5 fase yang masing-masing punya kriteria selesai yang bisa diuji.

1. Export dokumen ini ke Markdown, simpan sebagai `docs/BRIEF.md` di repo baru (misalnya `mataharilabs/asiacommerce-crm`).
2. Buka Claude Code di repo itu dan beri perintah: *"Baca docs/BRIEF.md. Kerjakan Fase 0 saja. Buat rencana dulu, tunggu persetujuan saya, lalu kerjakan sampai semua acceptance criteria Fase 0 lulus."*
3. Setelah satu fase selesai dan dicek, lanjut ke fase berikutnya dengan perintah yang sama. Jangan minta semua fase sekaligus.
4. Untuk Fase 1a bagian gateway, buka Claude Code terpisah di repo `mataharilabs/wa-gateway`.

**Konteks produk.** CRM ini menyatukan semua chat pelanggan ke satu inbox: satu thread per pelanggan, lintas nomor. Pengguna utama tim Sales, lalu tim CS; awalnya 1 sampai 2 nomor WhatsApp dan 1 sampai 2 agen. Pembeda utamanya AI Agent yang membalas otomatis, dengan agen manusia bisa mengambil alih kapan saja.

**Rujukan wajib.** Ikuti keduanya; jika brief ini berbeda dengan rujukan, brief ini yang berlaku.

- [Rancangan Omnichannel CRM AsiaCommerce](https://claude.ai/artifact/WWUGqmbt7s4h88rBaeanNg): design doc yang sudah disetujui.
- [Prototipe AsiaCommerce Inbox](https://claude.ai/artifact/F68E2YqzgfchBqTUYk4ov7): acuan tampilan dan alur UI (data contoh). Simpan salinan HTML-nya di `docs/prototype.html` sebagai acuan visual.

## Stack & arsitektur

Satu backend Laravel di Vercel menerima semua channel, menyimpan pesan di Neon, dan melempar pekerjaan berat ke QStash; karena Vercel serverless, tidak ada proses yang hidup terus di sisi CRM.

| Lapisan | Pilihan | Catatan untuk implementasi |
| --- | --- | --- |
| Backend | Laravel versi stabil terbaru, PHP 8.3+ | Monorepo: `backend/` (Laravel API) dan `frontend/` (SPA) |
| Frontend | React + Mantine, Vite SPA, TypeScript | Ikuti tata letak prototipe: sidebar kiri, Chats 3 kolom, bottom nav di mobile |
| Database | PostgreSQL di Neon + pgvector | Koneksi pooled untuk app, koneksi langsung (`DB_URL_DIRECT`) untuk migrasi |
| Hosting | Vercel: Laravel lewat runtime PHP komunitas (`vercel-php`), SPA sebagai static | Uji di Fase 0; jika gagal, backend pindah ke VPS dan Vercel hanya untuk SPA |
| Antrian | Upstash QStash | Setiap job = HTTP POST ke `/api/jobs/{job}`, diverifikasi signature QStash, idempoten, retry otomatis |
| Realtime | Pusher (atau Ably) + Laravel Echo | Private channel per tim dan per percakapan; auth lewat `/broadcasting/auth` |
| Scheduler | Vercel Cron | Memanggil `/api/cron/{task}` dengan secret header |
| Media | S3-compatible (Cloudflare R2 disarankan) | Upload/download lewat presigned URL, bukan lewat fungsi Vercel |
| WA Baileys | Gateway `mataharilabs/wa-gateway` di Railway | Satu instance per nomor; Laravel memanggil dengan API key per instance |
| WA Cloud API | Langsung dari Laravel (Graph API + webhook) | Versi Graph API disimpan di config |
| AI | Claude API dari job Laravel | Model di config (`AI_MODEL`); tidak pernah dipanggil di request agen |

**Alur pesan masuk.** Gateway atau Meta → webhook Laravel (verifikasi signature, simpan pesan, balas 200 dalam < 1 detik) → event Pusher ke inbox → jika percakapan dipegang AI, publish job `ai-reply` ke QStash.

**Alur pesan keluar.** Agen kirim → pesan disimpan status `pending` dan langsung tampil → job `send-message` memanggil adapter channel → simpan `external_message_id` → status diperbarui dari webhook (`sent`, `delivered`, `read`, `failed`).

**Adapter channel.** Satu interface `ChannelAdapter` dengan `send(Message)`, `parseWebhook(Request)`, `connectionStatus()`, dan implementasi `BaileysGatewayAdapter` serta `WhatsAppCloudAdapter`. Inbox tidak boleh tahu adapter mana yang dipakai; Instagram nanti cukup menambah satu adapter.

## Model data

Kontak (orangnya) dipisah dari identitas channel (nomor WA, nanti akun IG), dan satu kontak punya paling banyak satu percakapan aktif per tim. Nama tabel dan kolom dalam bahasa Inggris; semua ID memakai ULID.

| Tabel | Kolom penting | Aturan |
| --- | --- | --- |
| `teams` | id, name (`Sales`, `CS`), assignment\_rule (`round_robin` / `manual`) | Seed: Sales, CS |
| `users` | id, name, email, password, role (`admin`/`supervisor`/`agent`), team\_id, is\_online, last\_seen\_at |  |
| `channels` | id, type (`whatsapp`/`instagram`), provider (`baileys`/`cloud_api`), name, phone\_e164, team\_id, status (`connected`/`disconnected`/`pending_qr`), credentials (encrypted JSON), connected\_at | Badge metode diambil dari `provider` |
| `contacts` | id, name, phone\_e164, email, company, city, interest, owner\_id, custom (JSONB) | Dicocokkan lewat nomor E.164 |
| `contact_identities` | id, contact\_id, channel\_type, external\_id | Unik (channel\_type, external\_id) |
| `labels`, `contact_label` | id, name, color | Tidak ada pipeline atau nilai deal |
| `conversations` | id, contact\_id, team\_id, channel\_id, status (`new`/`open`/`waiting`/`closed`), handled\_by (`ai`/`human`), assignee\_id, ai\_agent\_id, last\_message\_at, last\_inbound\_at, unread\_count, sentiment, ai\_summary | Partial unique index (contact\_id, team\_id) WHERE status <> `closed` |
| `messages` | id, conversation\_id, contact\_id, channel\_id, direction (`in`/`out`), sender\_type (`contact`/`agent`/`ai`/`system`), sender\_id, type (`text`/`image`/`document`/`audio`/`video`/`template`), body, media\_path, media\_mime, external\_id, status (`pending`/`sent`/`delivered`/`read`/`failed`), error, created\_at | Unik (channel\_id, external\_id) untuk dedup webhook |
| `notes` | id, conversation\_id, user\_id, body, mentions (JSONB) | Tidak pernah terkirim ke pelanggan |
| `templates` | id, kind (`quick_reply`/`meta_hsm`), shortcut, title, body, team\_id (null = semua), channel\_id, language, category, meta\_status, meta\_reject\_reason, usage\_count |  |
| `ai_agents` | id, name, is\_active, mode (`auto`/`draft`), persona\_prompt, tone, language, channel\_ids, team\_ids, active\_hours (JSONB), handoff\_rules (JSONB), allowed\_actions (JSONB), model |  |
| `ai_knowledge` | id, ai\_agent\_id, title, source\_type (`text`/`file`), content, file\_path | Dipecah ke `ai_knowledge_chunks` (chunk, embedding vector) |
| `ai_drafts` | id, conversation\_id, ai\_agent\_id, body, status (`pending`/`sent`/`discarded`) | Untuk mode Draf |
| `conversation_events` | id, conversation\_id, type (`assigned`/`takeover`/`handoff`/`status_changed`/`transferred`/`label_added`), actor\_type, actor\_id, meta (JSONB), created\_at | Audit trail + sumber data Dashboard |
| `webhook_logs` | id, source, payload (JSONB), processed\_at, error | Disimpan 14 hari, dibersihkan cron |

**Thread per pelanggan.** Halaman Chats menampilkan semua `messages` milik satu `contact_id` (lintas tim dan nomor) dalam satu thread berurutan waktu, dengan tab per percakapan tim (Sales, CS) seperti di prototipe. Status, assignee, dan AI berlaku per percakapan, bukan per kontak.

## Aturan bisnis yang wajib dipatuhi

Aturan ini sudah diputuskan pemilik produk; jangan diubah tanpa bertanya.

1. **Nomor balasan dikunci.** Balasan selalu keluar dari nomor perusahaan yang dihubungi pelanggan di percakapan itu (`conversations.channel_id`). Composer hanya menampilkan info "Membalas dari: {nama nomor} {badge metode}", bukan dropdown. Ini mengganti dropdown "Balas dari" yang ada di prototipe dan design doc.
2. **Jendela 24 jam hanya untuk Cloud API.** Untuk nomor `cloud_api`, composer menampilkan "Bebas balas: sisa 21 jam 30 mnt" dihitung dari `last_inbound_at`. Saat jendela habis, teks bebas dikunci dan agen hanya bisa memilih template HSM yang disetujui. Nomor `baileys` tidak menampilkan apa pun soal jendela. Backend juga menolak kirim teks bebas di luar jendela (jangan hanya dikunci di UI).
3. **Badge metode di mana-mana.** Setiap nomor tampil dengan badge "QR · Baileys" (warna peringatan) atau "Resmi · Cloud API" (warna sukses) di Channels, daftar chat, header chat, dan composer. Admin memilih metode saat menambah nomor; memilih Baileys menampilkan peringatan risiko blokir.
4. **Routing pesan masuk.** Pesan masuk dicocokkan ke kontak lewat nomor E.164 (normalisasi `08…` dan `62…` ke `+62…`; kontak baru dibuat jika belum ada). Pesan masuk ke percakapan aktif milik tim pemilik nomor yang dihubungi; jika belum ada, buat percakapan baru berstatus `new`.
5. **Sales dan CS sekaligus.** Satu kontak boleh punya satu percakapan aktif per tim. Agen bisa "Buka untuk tim CS/Sales" (membuat percakapan tim lain untuk kontak yang sama) atau "Oper ke tim" (memindahkan percakapan). Keduanya dicatat di `conversation_events` dan tampil sebagai pesan sistem di thread.
6. **Satu percakapan, satu pemegang.** Penugasan round-robin di antara agen online dalam tim, atau diambil manual. Agen lain tetap bisa melihat, tetapi tombol kirim menampilkan konfirmasi jika ia bukan assignee.
7. **Status chat.** `new` → `open` → `waiting` (menunggu pelanggan) → `closed`. Pesan masuk ke percakapan `waiting` atau `closed` membukanya kembali menjadi `open` (untuk `closed`, buat percakapan baru).
8. **AI dan manusia.** `handled_by` = `ai` atau `human`. "Ambil alih" langsung menghentikan AI di percakapan itu sampai agen menekan "Kembalikan ke AI". Balasan AI selalu ditandai "AI" di thread.
9. **Kontak pakai label saja.** Tidak ada pipeline, tahap, atau nilai deal. Label seed: Prospek, Negosiasi, Closing, Pelanggan lama, Komplain, VIP, Reseller.
10. **Keamanan Baileys.** Tidak ada broadcast atau kirim massal. Batasi kirim keluar per nomor Baileys (default 20 pesan/menit, bisa diatur). Agen tidak boleh memulai chat ke nomor yang belum pernah mengirim pesan lewat nomor Baileys.
11. **Data pribadi (UU PDP).** Kredensial channel dan API key dienkripsi (`encrypted` cast). Agen hanya melihat percakapan timnya; Admin dan Supervisor melihat semua.

## Fase pengerjaan

Kerjakan berurutan: Fase 0, Fase 1a-G (gateway), Fase 1a, Fase 1b, Fase 1c. Fase 2 (Instagram) hanya disiapkan lewat adapter, tidak dibangun. Satu fase dianggap selesai hanya jika semua acceptance criteria lulus dan dibuktikan dengan test otomatis atau langkah uji manual yang ditulis di PR.

### Fase 0: Fondasi & uji Vercel

Tujuan: memastikan Laravel bisa jalan di Vercel dengan Neon, QStash, dan Pusher sebelum fitur dibangun.

- Monorepo `backend/` + `frontend/`, `vercel.json`, `.env.example` lengkap, README cara jalan lokal (Docker Compose untuk Postgres lokal).
- Migrasi semua tabel di bagian Model data, seeder: 2 tim, 1 admin, 7 label.
- Auth: login email + password (Laravel Sanctum, SPA cookie), peran `admin`/`supervisor`/`agent`, policy per tim.
- Kerangka SPA: sidebar Dashboard, Chats, Contacts, Templates, Channels, AI Agent (AI Agent boleh kosong dulu), mode gelap/terang, responsif seperti prototipe.
- Endpoint `/api/jobs/{job}` dengan verifikasi signature QStash, `/api/cron/{task}` dengan secret, broadcasting Pusher.
- CI GitHub Actions: Pint, PHPStan (level 6), Pest, ESLint, build frontend.

Acceptance criteria:

- [ ] Deploy preview di Vercel bisa login, membaca dan menulis ke Neon (pooled), dan migrasi jalan lewat koneksi langsung.
- [ ] Job contoh dikirim ke QStash, dipanggil balik ke Vercel, dan gagal pertama kali lalu sukses saat retry.
- [ ] Event contoh dari backend muncul di browser lewat Pusher dalam < 2 detik.
- [ ] Vercel Cron memanggil `/api/cron/ping` dan tercatat di log; tanpa secret ditolak 401.
- [ ] Agen tim CS tidak bisa membuka data percakapan tim Sales (test policy).
- [ ] Jika salah satu poin di atas gagal di runtime PHP Vercel, berhenti dan laporkan dengan bukti, plus usulan pindah backend ke VPS.

### Fase 1a-G: Upgrade gateway Baileys (repo `mataharilabs/wa-gateway`)

Tujuan: gateway yang sekarang hanya kirim teks dari satu nomor (`POST /send`, `GET /qr`, `GET /status`, `POST /logout`) bisa melayani inbox. Jangan merusak pemakaian SSO yang sudah ada: endpoint lama tetap kompatibel.

- Listener `messages.upsert`: kirim pesan masuk (teks, gambar, dokumen, audio, video, caption, quoted message id, nama push) ke `WEBHOOK_URL` dengan header `X-Signature` HMAC-SHA256 dari `WEBHOOK_SECRET`. Abaikan pesan grup, status/story, dan pesan dari diri sendiri kecuali dikirim dari HP (tandai `from_me: true` agar CRM bisa menampilkannya).
- Listener `messages.update` dan receipt: kirim status `sent`, `delivered`, `read`, `failed` dengan message id ke webhook yang sama.
- Event koneksi (`connection.update`): kirim `connected`, `disconnected`, `qr_required` ke webhook.
- `POST /send` mengembalikan `{ id }` (WhatsApp message id). Tambah `POST /send-media` dengan `{to, type, url, caption, filename}`.
- Media masuk diunduh, diunggah ke bucket S3/R2 (`S3_*` env), dan URL/key-nya dikirim di payload webhook.
- Retry webhook 3 kali dengan backoff; log jika tetap gagal.
- Satu instance Railway per nomor CRM (volume sesi dan `GATEWAY_API_KEY` sendiri). Dokumentasikan langkah deploy instance baru di README.

Acceptance criteria:

- [ ] Pesan teks dan gambar yang dikirim ke nomor uji sampai di webhook dummy (misalnya webhook.site atau endpoint lokal) dalam < 3 detik dengan signature valid.
- [ ] `POST /send` mengembalikan id, dan status `delivered` lalu `read` untuk id itu sampai di webhook.
- [ ] Logout dari HP memicu event `disconnected` ke webhook.
- [ ] Pemanggilan `POST /send` lama dari SSO tetap berhasil tanpa perubahan di sisi SSO.

### Fase 1a: Inbox WhatsApp (Baileys)

Tujuan: tim Sales bisa memakai CRM sebagai satu-satunya tempat membalas WhatsApp.

**Channels**

- Daftar nomor sebagai kartu: nama, nomor, badge metode, status koneksi (titik hijau/merah/kuning), tim default, jumlah chat hari ini.
- Wizard "Tambah nomor": pilih metode (Baileys atau Cloud API; Cloud API boleh tampil "segera" sampai Fase 1c), isi URL dan API key instance gateway, tampilkan QR dari `GET /qr` (polling tiap 3 detik sampai `connected`), tetapkan tim.
- Tombol "Putuskan" (memanggil `POST /logout`) dan "Sambung ulang". Kartu Instagram tampil sebagai "Fase 2".
- Webhook `/api/webhooks/baileys/{channel}` memverifikasi signature per channel.

**Chats** (ikuti tata letak 3 kolom prototipe)

- Kolom kiri: pencarian (nama, nomor, isi pesan), filter cepat (Semua, Belum dibalas, Milik saya, Ditangani AI), filter tim, nomor, status, agen, label. Item menampilkan avatar, nama, waktu, cuplikan, badge tim, tag AI, jumlah belum dibaca.
- Kolom tengah: header kontak + badge nomor, tab per tim (Sales/CS) bila kontak punya keduanya, bar status AI/manusia, thread dengan pemisah hari, gelembung masuk/keluar/AI/catatan/pesan sistem, centang status (pending, terkirim, diterima, dibaca, gagal + tombol kirim ulang).
- Composer: mode Balas dan Catatan internal, quick reply dengan ketik `/`, lampiran (gambar, dokumen) lewat presigned upload, info "Membalas dari" (aturan bisnis 1). Enter kirim, Shift+Enter baris baru.
- Kolom kanan: profil kontak (bisa diedit), label, penanggung jawab per tim, status chat, tombol Ambil/Oper ke agen/Oper ke tim/Buka untuk tim lain/Tandai selesai, riwayat percakapan, catatan.
- Realtime: pesan baru, status kirim, perubahan assignee, dan indikator "sedang melihat" antar agen lewat Pusher. Notifikasi browser + suara untuk pesan baru di percakapan milik saya.
- Penugasan round-robin saat percakapan baru dibuat (lihat aturan bisnis 6).

**Contacts**

- Tabel kontak dengan pencarian, filter label, filter pemilik; drawer detail seperti prototipe.
- Tambah/edit kontak, kelola label (nama + warna), impor dan ekspor CSV (kolom: nama, nomor, email, perusahaan, kota, label).

**Templates (quick reply)**

- CRUD quick reply: shortcut (`/salam`), judul, isi dengan variabel `{{nama}}`, `{{agen}}`, tim (Semua/Sales/CS), hitungan pemakaian.
- Tab "Template resmi Meta" tampil kosong dengan keterangan "tersedia setelah nomor Cloud API tersambung".

**Dashboard**

- Filter periode Hari ini, 7 hari, 30 hari. KPI: chat masuk, belum dibalas, rata-rata waktu respon pertama, porsi ditangani AI.
- Grafik percakapan per hari (manusia vs AI), chat per agen, chat per nomor, daftar "Perlu perhatian" (belum dibalas, sentimen negatif di atas).
- Semua angka dihitung dari `messages` dan `conversation_events`, bukan angka contoh.

Acceptance criteria:

- [ ] Admin menambah nomor Baileys lewat QR dari halaman Channels, dan status berubah ke Tersambung tanpa reload.
- [ ] Pesan dari nomor baru membuat kontak (E.164) dan percakapan `new` untuk tim pemilik nomor, tampil di inbox agen dalam < 3 detik tanpa reload.
- [ ] Webhook yang sama dikirim dua kali tidak membuat pesan ganda.
- [ ] Agen membalas teks, gambar, dan dokumen; status berubah sampai "dibaca" sesuai HP pelanggan.
- [ ] Composer menampilkan "Membalas dari" nomor yang dihubungi pelanggan dan tidak ada pilihan nomor lain; API menolak kirim lewat channel lain (test).
- [ ] Nomor Baileys tidak menampilkan info jendela 24 jam.
- [ ] Kontak yang chat ke nomor Sales lalu ke nomor CS punya satu thread dengan dua tab tim, masing-masing dengan assignee dan status sendiri.
- [ ] Catatan internal tidak pernah terkirim ke WhatsApp (test).
- [ ] Quick reply `/salam` mengisi `{{nama}}` dan `{{agen}}` dengan benar.
- [ ] Impor CSV 500 kontak berhasil dan nomor ganda digabung, bukan diduplikasi.
- [ ] Angka Dashboard cocok dengan hitungan manual dari data uji seed.
- [ ] Tampilan dipakai dengan nyaman di lebar 375 px (mobile) dan 1440 px.
- [ ] Uji lapangan: tim Sales membalas WA hanya lewat CRM selama 2 minggu (dicek pemilik produk, bukan oleh Claude Code).

### Fase 1b: AI Agent dengan serah ke manusia

Tujuan: AI menjawab pertanyaan umum di satu nomor uji, diawasi agen manusia.

- Halaman AI Agent (seperti prototipe): daftar agent, form persona/prompt, gaya bicara, bahasa, nomor dan tim yang dilayani, jam aktif (24 jam / hanya di luar jam kerja dengan jam mulai-selesai), mode Otomatis atau Draf.
- Basis pengetahuan: tempel teks atau unggah PDF/DOCX; teks dipecah per sekitar 800 token, embedding disimpan di pgvector; saat menjawab ambil 5 potongan teratas. Penyedia embedding diletakkan di balik interface agar bisa diganti.
- Job `ai-reply` (QStash): kirim riwayat 20 pesan terakhir, data kontak, potongan basis pengetahuan, dan aturan ke Claude API memakai tool use dengan output terstruktur: `reply`, `confidence`, `handoff` (+ alasan), `actions` (beri label, isi nama/kota/minat, ubah status, serahkan ke tim) dan `summary`.
- Mode Otomatis: balasan langsung dikirim lewat adapter, ditandai "AI". Mode Draf: balasan disimpan di `ai_drafts` dan tampil di composer dengan tombol Kirim, Edit, Buang.
- Aturan serah: pelanggan minta bicara dengan orang, kata kunci (default: komplain, refund, nego, diskon, kecewa), AI tidak yakin, atau sudah N balasan AI tanpa selesai (default 6). Saat serah: AI berhenti, menulis ringkasan untuk agen, `handled_by` jadi `human`, percakapan masuk antrian round-robin, pesan sistem di thread.
- Tombol "Ambil alih" dan "Kembalikan ke AI" di bar status chat. Pesan agen manusia di percakapan AI otomatis dianggap ambil alih.
- Ringkasan AI dan sentimen (positif/netral/negatif) di panel kanan, diperbarui setiap 5 pesan masuk.
- Tester di halaman AI Agent untuk mencoba percakapan tanpa mengirim ke WhatsApp.
- Tampilan pantau supervisor: filter "Ditangani AI" + peringatan sentimen negatif di Dashboard dan daftar chat.
- Debounce: tunggu 8 detik setelah pesan masuk terakhir sebelum AI membalas, supaya pesan beruntun dijawab sekali.

Acceptance criteria:

- [ ] Pertanyaan yang jawabannya ada di basis pengetahuan dijawab benar di tester dan di WhatsApp nomor uji.
- [ ] Tiga pesan beruntun dalam 5 detik hanya menghasilkan satu balasan AI.
- [ ] Pesan berisi "saya mau komplain" memicu serah: AI berhenti, ringkasan muncul, percakapan masuk ke agen manusia.
- [ ] Setelah "Ambil alih", tidak ada balasan AI lagi di percakapan itu (test), sampai "Kembalikan ke AI".
- [ ] Mode Draf tidak pernah mengirim pesan tanpa klik agen.
- [ ] AI tidak membalas di luar jam aktif atau di nomor yang tidak ditugaskan.
- [ ] Kegagalan Claude API (timeout, 5xx) di-retry QStash lalu jatuh ke manusia, tidak membuat balasan ganda.
- [ ] Setiap balasan AI tercatat lengkap (prompt ringkas, jawaban, confidence) untuk audit.

### Fase 1c: WhatsApp Cloud API

Tujuan: admin bisa menambah nomor resmi di samping nomor Baileys, tanpa mengubah inbox.

- Wizard Channels untuk Cloud API: WABA ID, Phone Number ID, access token permanen (System User), App Secret; tombol "Uji koneksi". Tampilkan URL webhook dan verify token untuk disalin ke Meta App.
- `WhatsAppCloudAdapter`: verifikasi `GET` webhook, verifikasi `X-Hub-Signature-256`, pesan masuk (teks, media lewat unduh Graph API lalu simpan ke R2), status, error code.
- Jendela 24 jam (aturan bisnis 2): "Bebas balas: sisa …" di composer dan di daftar chat; di luar jendela composer terkunci dan menawarkan template HSM.
- Template resmi Meta: sinkron dari Graph API (nama, kategori, bahasa, status Disetujui/Menunggu/Ditolak + alasan) lewat tombol dan Vercel Cron harian; kirim template dengan form isi variabel `{{1}}`, `{{2}}`.
- Migrasi nomor Baileys ke Cloud API: ubah `provider` channel tanpa kehilangan riwayat di CRM.

Acceptance criteria:

- [ ] Nomor Cloud API uji menerima dan mengirim teks dan gambar lewat inbox yang sama dengan nomor Baileys.
- [ ] Composer menampilkan badge "Resmi · Cloud API" dan sisa jendela yang benar; setelah 24 jam dari pesan masuk terakhir teks bebas terkunci di UI dan ditolak API.
- [ ] Template yang disetujui bisa dikirim di luar jendela; balasan pelanggan membuka jendela lagi.
- [ ] Webhook dengan signature salah ditolak 401.
- [ ] Satu channel yang dimigrasi dari Baileys ke Cloud API tetap menampilkan riwayat lamanya.

### Fase 2: Instagram DM (jangan dibangun sekarang)

Cukup pastikan arsitektur siap: `channels.type = instagram`, `contact_identities` menerima IGSID, adapter bisa ditambah tanpa mengubah inbox, dan aturan jendela per provider ditaruh di adapter (IG: 24 jam, tag human agent 7 hari). Tombol "Gabungkan kontak" manual masuk fase ini.

## Di luar scope

Jangan bangun hal berikut, walaupun terlihat berguna: Facebook Messenger, broadcast atau kirim massal, pipeline penjualan atau nilai deal, integrasi ERP/toko online/data order, aplikasi mobile native, dan Instagram DM (Fase 2, nanti).

## Aturan kerja untuk Claude Code

- Kerjakan satu fase per sesi. Mulai dengan rencana singkat (file yang dibuat, urutan, risiko) dan tunggu persetujuan.
- Satu branch dan satu pull request per fase (atau per bagian besar fase), dengan daftar acceptance criteria yang dicentang dan langkah uji manual di deskripsi PR.
- Tulis test Pest untuk webhook, policy tim, routing pesan, aturan nomor balasan, jendela 24 jam, dan aturan serah AI. Mock gateway, Graph API, QStash, dan Claude API di test; jangan memanggil layanan asli di CI.
- Semua webhook: verifikasi signature, simpan payload ke `webhook_logs`, balas 200 cepat, proses berat lewat QStash, idempoten berdasarkan `external_id`.
- Jangan menyimpan secret di repo. Semua kunci lewat env Vercel/Railway; daftar lengkap di `.env.example`.
- Teks UI dalam Bahasa Indonesia seperti prototipe; kode, nama tabel, dan commit dalam bahasa Inggris.
- Jika keputusan di brief ini bertabrakan dengan kenyataan teknis (misalnya runtime PHP di Vercel tidak stabil, atau batas waktu fungsi terlampaui), berhenti dan jelaskan pilihan, jangan diam-diam mengganti arsitektur.
- Cek dokumentasi terbaru (Laravel, Baileys, WhatsApp Cloud API, QStash, Pusher, Claude API) sebelum menulis integrasi; jangan mengandalkan ingatan untuk versi API.
