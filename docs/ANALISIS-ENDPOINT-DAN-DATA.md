# Analisis Endpoint & Data yang Belum Dimiliki

Dokumen ini memetakan kebutuhan data untuk tampilan semua role di `tiquet-frontend`
dan membandingkannya dengan endpoint yang benar-benar sudah ada di `tiquet-be`.

- Basis route backend: `tiquet-be/internal/*/routes.go` (prefix `/api/v1`).
- Basis UI: `tiquet-frontend/app/(app)` dan `tiquet-frontend/services`.
- Status: **UI-only upgrade**. Backend belum diubah. Panel yang belum punya sumber
  data memakai data contoh dari `lib/sample-data.ts` dan ditandai `SampleDataNote`.

---

## 1. Ringkasan Perubahan UI

| Area | Chart / panel baru | Sumber data saat ini |
| --- | --- | --- |
| Organizer dashboard | Spotlight penghasilan + tren, ringkasan pencairan, KPI event/tiket/check-in, tren penjualan tiket, status order, pendapatan per event | Analytics overview/sales + payout nyata; data contoh untuk order & saat analytics kosong |
| Organizer laporan | Tren pendapatan, komposisi kategori, pendapatan per event | Analytics + events + data contoh kategori |
| Organizer transaksi | Tren transaksi lunas, status transaksi, tabel order | Data contoh (endpoint order organizer belum ada) |
| Admin dashboard | Spotlight pendapatan platform + tren, ringkasan keuangan (payout/refund), KPI tiket/order/pengguna/event, status order, kategori, event terlaris, organizer teratas, tren tiket | Analytics overview/sales + payout & refund nyata; data contoh untuk order & saat analytics kosong |
| Admin transaksi | GMV harian, status transaksi, tabel order | Analytics + data contoh order |
| Admin organizer | Status verifikasi, GMV per organizer | Data organizer + data contoh |
| Admin event | Status event, event terlaris | Data event + data contoh |
| Admin refund | Komposisi status refund | Statistik turunan dari daftar refund |
| Admin payout | Status pencairan | Daftar payout |
| Admin pengguna | Komposisi role, pertumbuhan pengguna | Daftar user + data contoh growth |
| Admin aktivitas | Aktivitas per aktor, volume harian | Audit log |
| Gate dashboard | Check-in per jam, hasil scan | Daftar check-in / summary + data contoh |
| Profil semua role | Tren & komposisi sesuai role | Data contoh |

> Catatan: `SampleDataNote` selalu ditampilkan pada panel yang memakai data contoh
> agar tidak disalahartikan sebagai data produksi.

---

## 2. Endpoint yang Sudah Tersedia

### 2.1 Auth & User

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| POST | `/auth/register` | Registrasi |
| POST | `/auth/login` | Login |
| POST | `/auth/refresh` | Refresh token |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Profil sesi |
| PUT | `/users/me` | Update profil sendiri |
| GET | `/admin/users` | Daftar user (admin) |
| GET | `/admin/users/:id` | Detail user |
| PUT | `/admin/users/:id/status` | Aktif/suspend |
| POST | `/admin/users/:id/roles` | Tambah role |
| DELETE | `/admin/users/:id/roles/:role` | Hapus role |

### 2.2 Organizer

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| POST/GET/PUT | `/organizer/profile` | Profil organizer |
| POST/GET | `/organizer/documents` | Metadata dokumen |
| DELETE | `/organizer/documents/:id` | Hapus dokumen |
| POST | `/organizer/submit-verification` | Ajukan verifikasi |
| POST/GET | `/organizer/staff` | Tim/staff |
| DELETE | `/organizer/staff/:user_id` | Hapus staff |
| POST/GET | `/organizer/venues` | Venue |
| GET/PUT/DELETE | `/organizer/venues/:id` | Detail/ubah/hapus venue |
| POST/GET | `/organizer/events` | Event |
| GET/PUT/DELETE | `/organizer/events/:id` | Detail/ubah/hapus event |
| POST | `/organizer/events/:id/submit` | Ajukan tayang |
| POST | `/organizer/events/:id/cancel` | Batalkan event |
| POST/GET | `/organizer/events/:event_id/tickets` | Tiket event |
| GET/PUT/DELETE | `/organizer/events/:event_id/tickets/:id` | Detail/ubah/hapus tiket |
| POST/GET | `/organizer/payouts` | Pencairan dana |
| GET | `/organizer/payouts/:id` | Detail pencairan |
| GET | `/organizer/analytics/overview` | Total order/revenue/tiket/check-in |
| GET | `/organizer/analytics/sales` | Deret penjualan (`group_by=day/week/month`) |
| GET | `/organizer/analytics/attendees` | Peserta per event |

### 2.3 Admin

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| GET | `/admin/organizers` | Daftar organizer |
| GET | `/admin/organizers/:id` | Detail organizer |
| POST | `/admin/organizers/:id/verify` | Verifikasi |
| POST | `/admin/organizers/:id/reject` | Tolak |
| GET | `/admin/events` | Daftar event |
| GET | `/admin/events/:id` | Detail event |
| POST | `/admin/events/:id/approve` | Setujui event |
| POST | `/admin/events/:id/reject` | Tolak event |
| GET | `/admin/events/:event_id/tickets` | Tiket per event |
| GET | `/admin/refunds` | Daftar refund |
| GET | `/admin/refunds/:id` | Detail refund |
| POST | `/admin/refunds/:id/approve` | Setujui refund |
| POST | `/admin/refunds/:id/reject` | Tolak refund |
| POST | `/admin/refunds/:id/process` | Proses refund |
| GET | `/admin/payouts` | Daftar payout |
| GET | `/admin/payouts/:id` | Detail payout |
| POST | `/admin/payouts/:id/approve` | Setujui payout |
| POST | `/admin/payouts/:id/reject` | Tolak payout |
| POST | `/admin/payouts/:id/mark-paid` | Tandai cair |
| GET | `/admin/activity` | Audit log |
| GET | `/admin/analytics/overview` | Total platform |
| GET | `/admin/analytics/sales` | Deret GMV platform |

### 2.4 Publik, Customer & Gate

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| GET | `/event-categories` | Kategori event |
| GET | `/events` | Daftar event publik |
| GET | `/events/:id` | Detail event |
| GET | `/events/:id/tickets` | Tiket publik |
| POST | `/orders` | Buat order |
| GET | `/orders` | Order milik customer |
| GET | `/orders/:id` | Detail order |
| POST | `/orders/:id/cancel` | Batalkan order |
| POST | `/orders/:id/pay` | Buat pembayaran |
| GET | `/orders/:id/payment` | Status pembayaran |
| POST | `/payments/midtrans/notification` | Webhook Midtrans |
| GET | `/tickets` | E-ticket customer |
| GET | `/tickets/:id` | Detail e-ticket |
| GET | `/orders/:id/tickets` | Tiket per order |
| GET | `/refunds/eligible-orders` | Order yang bisa refund |
| POST/GET | `/refunds` | Ajukan/daftar refund |
| GET | `/refunds/:id` | Detail refund customer |
| GET | `/gate/events` | Event untuk gate |
| POST | `/gate/events/:event_id/scan` | Scan QR |
| POST | `/gate/events/:event_id/check-in/code` | Check-in manual |
| GET | `/gate/events/:event_id/summary` | Ringkasan check-in |
| GET | `/gate/events/:event_id/check-ins` | Riwayat check-in |

---

## 3. Endpoint & Data yang Belum Ada

### 3.1 Organizer

| Kebutuhan | Endpoint yang diusulkan | Dampak UI saat ini |
| --- | --- | --- |
| Daftar transaksi/order organizer | `GET /organizer/orders` (filter `status`, `event_id`, `q`, `from`, `to`, pagination) | `getOrganizerTransactions()` mengembalikan `[]`; halaman transaksi & dashboard memakai data contoh |
| Detail order untuk organizer | `GET /organizer/orders/:id` | Detail order belum bisa dibuka dari sisi organizer |
| Ringkasan saldo & payout | `GET /organizer/payouts/summary` atau `GET /organizer/balance` | `organizer.revenue` di-set `0`; panel saldo tidak akurat |
| Penjualan per tipe tiket | `GET /organizer/analytics/tickets` | Donut tipe tiket masih data contoh |
| Penjualan per kategori | `GET /organizer/analytics/categories` | Donut kategori memakai data contoh saat belum ada revenue |
| Penjualan per kota | `GET /organizer/analytics/cities` | Belum ada panel; dibutuhkan untuk ekspansi |
| Metode pembayaran | `GET /organizer/analytics/payment-methods` | Belum tersedia |
| Event terlaris + revenue | `GET /organizer/analytics/top-events` | Diturunkan manual dari overview per event (N+1 request) |
| Funnel konversi | `GET /organizer/analytics/funnel` (views → checkout → paid) | Belum ada; butuh tracking view event |
| Tingkat refund & check-in | `GET /organizer/analytics/quality` | Belum ada |
| Export laporan | `GET /organizer/reports/export` (CSV/XLSX) | Belum ada tombol export nyata |
| Penugasan staff per event | `POST/GET/DELETE /organizer/events/:id/staff` | Staff masih global, belum per event |
| Undo check-in | `POST /organizer/events/:id/check-ins/:id/undo` | Belum ada koreksi check-in |
| Notifikasi/announcement organizer | `GET/POST /organizer/notifications` | Belum ada modul notifikasi |

### 3.2 Super Admin

| Kebutuhan | Endpoint yang diusulkan | Dampak UI saat ini |
| --- | --- | --- |
| Daftar seluruh order platform | `GET /admin/orders` (filter status/event/organizer/date, pagination) | `getAllOrders()` mengembalikan `[]`; dashboard & halaman transaksi memakai data contoh |
| Detail order platform | `GET /admin/orders/:id` | Belum ada |
| Statistik refund | `GET /admin/refunds/stats` | Statistik dihitung dari daftar maksimal 100 item |
| Statistik payout | `GET /admin/payouts/stats` | Dihitung client-side dari daftar |
| Statistik organizer | `GET /admin/organizers/stats` | Dihitung client-side |
| Breakdown analytics | `GET /admin/analytics/categories`, `/cities`, `/payment-methods`, `/top-events`, `/top-organizers` | Panel breakdown masih data contoh / turunan |
| Funnel & refund rate platform | `GET /admin/analytics/funnel`, `/refunds` | Belum ada |
| Monitoring check-in global | `GET /admin/check-ins`, `GET /admin/events/:id/check-ins` | Endpoint check-in hanya untuk gate staff |
| Manajemen venue global | `GET/PUT/DELETE /admin/venues`, verifikasi/merge venue | Venue hanya scoped organizer |
| Manajemen kategori | `POST/PUT/DELETE /admin/event-categories` | Kategori hanya hasil seed + endpoint publik |
| Monitoring tiket platform | `GET /admin/tickets` (semua tipe tiket, kuota, terjual) | Hanya per event |
| Pengaturan platform | `GET/PUT /admin/settings` | `getPlatformSettings()` mengembalikan default; simpan no-op |
| Broadcast / notifikasi | `POST /admin/notifications/broadcast`, `GET /admin/notifications` | Belum ada |
| Export audit & transaksi | `GET /admin/activity/export`, `/admin/orders/export` | Belum ada |
| Manajemen refund → void tiket | Integrasi refund dengan status tiket | Tiket belum otomatis void saat refund |
| Payout disbursement | Integrasi bank/gateway payout + status | `mark-paid` masih manual |

### 3.3 Customer

| Kebutuhan | Endpoint yang diusulkan | Dampak UI saat ini |
| --- | --- | --- |
| Ulasan & rating event | `GET/POST /events/:id/reviews`, `GET /organizers/:id/reviews` | `event.rating` belum punya sumber nyata |
| Wishlist / event tersimpan | `GET/POST/DELETE /me/wishlist` | Belum ada |
| Notifikasi transaksi & reminder | `GET /notifications`, `POST /notifications/:id/read` | `notification.service.ts` sengaja melempar 501 |
| Ganti password | `POST /auth/change-password` | Belum ada |
| Lupa/reset password | `POST /auth/forgot-password`, `POST /auth/reset-password` | Halaman `forgot-password` hanya UI |
| Verifikasi email | `POST /auth/verify-email`, `POST /auth/resend-verification` | Belum ada |
| Upload foto profil | `POST /users/me/avatar` | Belum ada |
| Simpan phone & kota di server | Field `phone`, `city` pada `users` + `PUT /users/me` | UI menyimpan phone/kota di perangkat |
| Voucher / promo code | `POST /vouchers/validate`, `GET /vouchers` | Belum ada model voucher |
| Pemilihan kursi | Model seat + `GET /events/:id/seats`, `POST /orders` dengan seat | Belum ada |
| Riwayat & analitik belanja | `GET /me/insights` atau agregasi order | Grafik profil customer masih data contoh |
| Unduh invoice / e-ticket PDF | `GET /orders/:id/invoice`, `GET /tickets/:id/pdf` | Belum ada |
| Transfer tiket | `POST /tickets/:id/transfer` | Belum ada |
| Kalender / reminder event | `POST /tickets/:id/reminder` | Belum ada |
| Preferensi kategori | `GET/PUT /me/preferences` | Belum ada |

### 3.4 Gate Staff

| Kebutuhan | Endpoint yang diusulkan | Dampak UI saat ini |
| --- | --- | --- |
| Analitik check-in per jam | `GET /gate/events/:id/analytics/hourly` | Diturunkan dari daftar check-in / data contoh |
| Statistik hasil scan historis | `GET /gate/events/:id/analytics/results` | Summary hanya angka saat ini |
| Undo / override check-in | `POST /gate/events/:id/check-ins/:id/undo` | Belum ada |
| Penugasan & jadwal staff | `GET /gate/assignments` | Staff belum terhubung ke event |
| Riwayat scan per device/petugas | `GET /gate/events/:id/check-ins?staff_id=` | Belum ada filter |
| Mode offline / sinkronisasi | Endpoint batch sync | Belum ada (opsional) |

### 3.5 Lintas Modul

| Kebutuhan | Keterangan |
| --- | --- |
| Notifikasi (in-app/email/WA/push) | Belum ada modul, tabel, maupun endpoint |
| Upload file | Dokumen organizer hanya metadata `file_name`; poster event belum ada upload |
| Search & autocomplete | Pencarian masih filter client-side |
| Export CSV/XLSX | Belum ada untuk laporan, transaksi, peserta |
| Tracking interaksi | Dibutuhkan untuk funnel, conversion, dan popularitas |
| Rating agregat | Butuh tabel review/rating dan agregasi |
| Voucher & promosi | Belum ada model, validasi, atau penerapan di checkout |
| Seat & seating map | Belum ada model kursi |
| Pengaturan platform | Belum ada endpoint; frontend memakai default |
| Audit coverage | Perlu perluasan aksi yang dicatat + filter lanjutan |

---

## 4. Field/Data yang Perlu Ditambahkan

### `users`
- `phone`, `city` (agar profil tidak lagi disimpan lokal)
- `avatar_url`
- `email_verified_at`
- `last_login_at`

### `events`
- `poster_url` / `image_url`
- `slug`
- `rating_avg`, `rating_count`
- `view_count`
- `timezone`
- `refund_policy`, `terms`
- `promo_label`

### `organizers`
- `logo_url`
- `rating_avg`
- `available_balance`
- `total_revenue` (atau dihitung dari analytics)

### `orders`
- `payment_method` pada response daftar/detail
- `customer_name`, `customer_email` pada response organizer/admin
- `organizer_id` pada response admin
- `refund_status`

### `tickets`
- `seat_label` (jika ada seat selection)
- `holder_name`
- `qr_payload` (saat ini memakai `code`)
- status void yang terhubung ke refund

### Tabel baru yang dibutuhkan
- `reviews` (event_id, customer_id, rating, comment, created_at)
- `wishlists` (user_id, event_id)
- `vouchers` + `voucher_redemptions`
- `notifications`
- `event_views` / `analytics_events` (untuk funnel)
- `seats` / `seat_maps`
- `event_staff_assignments`
- `platform_settings`

---

## 5. Prioritas Rekomendasi

### P0 — memblokir tampilan inti
1. `GET /organizer/orders` + detail — agar halaman transaksi organizer nyata.
2. `GET /admin/orders` + detail — agar dashboard & transaksi admin nyata.
3. `GET /organizer/payouts/summary` / saldo — agar angka payout benar.
4. `GET /admin/refunds/stats`, `/admin/payouts/stats`, `/admin/organizers/stats` — hilangkan hitung client-side.
5. Field `payment_method` dan data customer pada response order.

### P1 — analitik & operasional
1. Breakdown analytics (kategori, kota, metode bayar, top event/organizer).
2. Statistik check-in per jam & hasil scan.
3. Notifikasi dasar (in-app) + penanda read.
4. Upload poster event & dokumen organizer.
5. Manajemen pengaturan platform.
6. Export laporan/transaksi/peserta.

### P2 — pertumbuhan & pengalaman
1. Review & rating.
2. Wishlist.
3. Voucher/promo.
4. Seat selection.
5. Funnel & conversion tracking.
6. Ganti/reset password, verifikasi email, avatar.

---

## 6. Catatan Implementasi Frontend

- `lib/sample-data.ts` menyimpan seluruh data contoh. Jangan dipakai untuk
  keputusan bisnis.
- Setiap panel yang memakai fallback wajib menampilkan `SampleDataNote`.
- `lib/preview.ts` mengaktifkan mode preview via `NEXT_PUBLIC_PREVIEW_MODE=true`
  dan menyediakan sesi demo per role.
- Service yang belum punya endpoint sengaja mengembalikan kosong/501 agar tidak
  memanggil route mati:
  - `getOrganizerTransactions()` → `[]`
  - `getAllOrders()` → `[]`
  - `getNotifications()` / `markNotificationAsRead()` → `501`
- Setelah endpoint di atas tersedia, cukup ganti fallback sample dengan data
  service dan hapus `SampleDataNote` pada panel terkait.
