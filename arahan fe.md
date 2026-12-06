Panduan Integrasi Frontend (Next.js) — Tiquet API

Dokumen ini ditulis untuk developer frontend dan AI agent frontend. Baca seluruhnya sebelum menulis kode yang memanggil API. Sumber kebenaran bentuk request/response adalah Swagger: http://localhost:8080/swagger/index.html (file mentah: /swagger/doc.json, format Swagger 2.0). Jika dokumen ini berbeda dengan Swagger, ikuti Swagger.

0. Aturan untuk AI agent
Jangan mengarang endpoint, field, atau kode error. Hanya gunakan yang ada di Swagger atau di dokumen ini. Jika sebuah endpoint tidak ada, berhenti dan tanyakan.
Sebelum membuat tipe TypeScript untuk sebuah endpoint, baca bentuk responsnya dari /swagger/doc.json (atau dari respons nyata), bukan menebak.
Jangan menaruh password, token, atau secret di kode. Gunakan variabel environment.
Jangan membuat halaman atau panggilan untuk fitur yang belum tersedia (lihat bagian 7).
Pengecekan role di frontend hanya untuk tampilan. Hak akses sebenarnya selalu dicek backend, jangan mengandalkan frontend untuk keamanan.
Gunakan TypeScript dengan tipe yang ketat. Jangan memakai any untuk respons API.
Kerjakan bertahap dan kecil. Jalankan npm run build dan lint sebelum menyatakan selesai.
1. Dasar
Hal	Nilai
Base URL lokal	http://localhost:8080/api/v1
Swagger UI	http://localhost:8080/swagger/index.html
Swagger JSON	http://localhost:8080/swagger/doc.json
Autentikasi	Header Authorization: Bearer <access_token>
Content-Type	application/json
Format respons (selalu sama)
ts
export type ApiSuccess<T> = { success: true; message: string; data: T };

export type ApiError = {
  success: false;
  message: string;
  error: { code: string; details: unknown[] };
};
Status HTTP yang perlu ditangani
Status	Arti	Tindakan di FE
200 / 201	Sukses	Tampilkan data
400	Request tidak valid	Tampilkan message
401	Token hilang / kedaluwarsa	Coba refresh token (lihat bagian 3), jika gagal arahkan ke login
403	Role tidak punya akses	Tampilkan halaman "tidak berhak"
404	Tidak ditemukan (juga dipakai untuk data milik orang lain)	Halaman tidak ditemukan
409	Konflik atau status tidak valid (mis. email sudah terdaftar, aksi tidak boleh di status ini)	Tampilkan message
422	Validasi gagal	Tampilkan message dan baca error.details untuk pesan per field
429	Terlalu banyak permintaan	Beri tahu pengguna untuk menunggu
5xx	Kesalahan server	Pesan umum, jangan tampilkan detail teknis

Kode error.code yang dipakai: UNAUTHORIZED, FORBIDDEN, BAD_REQUEST, CONFLICT, NOT_FOUND, VALIDATION_FAILED, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR. Pegangan utama tetap HTTP status.

Konvensi data
Harga: integer rupiah, tanpa desimal (contoh 1500000 = Rp 1.500.000).
Waktu: RFC3339 dengan zona, contoh 2027-03-14T19:00:00+07:00. Kirim dalam format yang sama.
ID: UUID (string).
Daftar: parameter page (mulai 1) dan limit (maksimal 100). Respons berisi data.items dan informasi pagination (lihat model PaginationMeta di Swagger).

Format tampilan yang disarankan:

ts
export const formatRupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
2. Menjalankan dan menghubungkan ke backend
A. Environment frontend
bash
# .env.local (frontend)
API_UPSTREAM_URL=http://localhost:8080
NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1

# .env (backend Tiquet-be)
CORS_ALLOWED_ORIGINS=http://localhost:3000

B. Akses langsung backend via CORS (dipakai project ini)

FE memanggil http://localhost:8080/api/v1 langsung dari browser. Karena beda origin (3000 → 8080), backend wajib mengizinkan origin FE lewat CORS_ALLOWED_ORIGINS.

lib/api.ts mengirim Accept, Content-Type (kecuali FormData), dan Authorization (bila ada token) — semuanya sudah termasuk AllowHeaders backend. Jangan menambah header custom tanpa memperbarui AllowHeaders, karena preflight OPTIONS akan gagal. Token disimpan di localStorage dan request memakai credentials: "omit" (backend AllowCredentials: false).

Preflight OPTIONS ditangani middleware CORS sebelum middleware auth, jadi tidak perlu token pada request preflight.

Jika CORS belum tersedia, set NEXT_PUBLIC_API_URL=/api/v1 sebagai fallback proxy Next.js; next.config.ts akan meneruskannya ke API_UPSTREAM_URL.

C. Backend harus sedang berjalan

Pilih salah satu:

Backend di laptop pemilik, diakses lewat IP jaringan yang sama atau terowongan sementara. Tanyakan alamatnya, lalu isi API_URL.
Jalankan sendiri (langkah di bagian 8).
3. Autentikasi
Endpoint
Method	Path	Body	Keterangan
POST	/auth/register	{ email, password, full_name, role }	role hanya "customer" atau "organizer". Password 8-72 karakter
POST	/auth/login	{ email, password }	Mengembalikan token dan data pengguna
POST	/auth/refresh	{ refresh_token }	Mengembalikan pasangan token baru
POST	/auth/logout	{ refresh_token }	Mencabut refresh token
GET	/auth/me	—	Butuh token. Data pengguna + role
Bentuk data
ts
export type Role = 'customer' | 'organizer' | 'gate_staff' | 'super_admin';

export type User = { id: string; email: string; full_name: string; roles: Role[] };

export type LoginData = {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number; // detik, saat ini 900 (15 menit)
  user: User;
};

/auth/register mengembalikan { id, email, full_name, roles }.

Aturan token (penting)
Access token berlaku 15 menit. Saat menerima 401, panggil /auth/refresh.
Refresh token berotasi: setiap refresh menghasilkan refresh token baru dan yang lama langsung tidak berlaku. Selalu simpan yang baru.
Jangan melakukan dua refresh bersamaan (akan membuat salah satunya gagal). Gunakan satu proses refresh yang dipakai bersama (single-flight).
Jika refresh gagal (401), hapus sesi dan arahkan ke halaman login.
Login dan register dibatasi per IP (10 per menit), jadi saat pengembangan bisa muncul 429.
Penyimpanan: untuk MVP, access token di memori dan refresh token di localStorage. Untuk produksi, pindahkan refresh token ke cookie httpOnly lewat Route Handler Next.js.
Contoh klien API (lib/api.ts)
ts
const BASE = '/api/v1'; // lewat proxy Next.js

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  localStorage.setItem('refresh_token', refresh);
}

export function clearTokens() {
  accessToken = null;
  localStorage.removeItem('refresh_token');
}

async function doRefresh(): Promise<boolean> {
  const rt = localStorage.getItem('refresh_token');
  if (!rt) return false;
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: rt }),
  });
  if (!res.ok) { clearTokens(); return false; }
  const json = await res.json();
  setTokens(json.data.access_token, json.data.refresh_token);
  return true;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  if (res.status === 401 && retry) {
    refreshing ??= doRefresh().finally(() => { refreshing = null; });
    if (await refreshing) return api<T>(path, init, false);
  }

  const json = await res.json();
  if (!res.ok) throw json; // bentuk ApiError
  return json.data as T;
}

Catatan: klien ini berjalan di browser (memakai localStorage). Untuk Server Components, buat varian yang membaca token dari cookie dan memanggil API_URL langsung.

4. Endpoint publik (tanpa token)
Method	Path	Keterangan
GET	/event-categories	Mengembalikan [{ id, name, slug }] (Konser, Festival, Seminar, Workshop, Olahraga, Pameran, Teater, Lainnya)
GET	/events	Query: q (cari judul), city, category (slug), from, to (RFC3339 atau YYYY-MM-DD), page, limit. Hanya event published yang belum selesai, urut start_at naik
GET	/events/:id	Detail event + venue + kategori + nama organizer. Event yang tidak published menghasilkan 404
GET	/events/:id/tickets	Daftar tiket aktif dari event published

Bentuk item event publik (contoh nyata):

ts
export type PublicEvent = {
  id: string;
  title: string;
  description: string;
  start_at: string;
  end_at: string;
  status: 'published';
  organizer_name: string;
  category: { id: number; name: string; slug: string };
  venue: { id: string /* + name, city, dll: cek Swagger */ };
};

Tiket publik memuat: id, name, description, price, currency, sale_start, sale_end, max_per_order, available, sale_status. sale_status bernilai upcoming | on_sale | ended | sold_out. Tombol beli hanya aktif bila on_sale. Jumlah kuota total, terjual, dan tertahan tidak dikirim ke publik. Hanya available.

Untuk bentuk lengkap (nama field venue, meta pagination, dan struktur data pada daftar tiket), baca model di Swagger sebelum membuat tipe.

5. Endpoint terproteksi
Role organizer (butuh token)

Pemilik organizer mengelola profil, event, dan petugas. Organizer harus diverifikasi admin sebelum bisa mengajukan event atau membuat petugas.

Area	Endpoint
Profil	POST/GET/PUT /organizer/profile
Dokumen verifikasi (metadata)	POST/GET /organizer/documents, DELETE /organizer/documents/:id
Pengajuan verifikasi	POST /organizer/submit-verification
Petugas gerbang	POST/GET /organizer/staff, DELETE /organizer/staff/:user_id
Venue	POST/GET /organizer/venues, GET/PUT/DELETE /organizer/venues/:id
Event	POST/GET /organizer/events, GET/PUT/DELETE /organizer/events/:id, POST /organizer/events/:id/submit, POST /organizer/events/:id/cancel
Tiket	POST/GET /organizer/events/:event_id/tickets, GET/PUT/DELETE /organizer/events/:event_id/tickets/:id

Status verifikasi organizer: draft → pending → verified atau rejected (disertai rejection_reason). Status event: draft → pending_review → published atau rejected; published → cancelled.

Contoh body:

json
// POST /organizer/profile
{ "name": "Konser Nusantara", "description": "EO uji coba", "contact_email": "eo@example.com", "contact_phone": "081234567890" }

// POST /organizer/venues
{ "name": "Istora Senayan", "address": "Jl. Pintu Satu Senayan, Jakarta", "city": "Jakarta", "capacity": 7000 }

// POST /organizer/events
{ "title": "Konser Nusantara 2027", "description": "...", "category_id": 1, "venue_id": "<uuid>",
  "start_at": "2027-03-14T19:00:00+07:00", "end_at": "2027-03-14T23:00:00+07:00" }

// POST /organizer/events/:event_id/tickets
{ "name": "VIP", "description": "Area depan panggung", "price": 1500000, "total_quota": 100,
  "sale_start": "2027-01-01T10:00:00+07:00", "sale_end": "2027-03-13T23:59:00+07:00", "max_per_order": 4, "sort_order": 1 }

Aturan yang perlu tercermin di UI:

Event hanya bisa diedit saat draft atau rejected. Saat pending_review semua terkunci.
Event yang sudah published hanya bisa dibatalkan (butuh reason 5-500 karakter).
Tiket pada event published: tidak bisa menambah atau menghapus. Hanya boleh menaikkan total_quota, mengubah sale_end, description, dan is_active. Harga dan nama terkunci.
Mengajukan event (submit) mensyaratkan organizer verified, data event lengkap, dan minimal satu tiket aktif. Jika tidak terpenuhi, hasilnya 409 atau 422 beserta error.details.
Role super_admin
Area	Endpoint
Organizer	GET /admin/organizers (query status, page, limit), GET /admin/organizers/:id, POST /admin/organizers/:id/verify, POST /admin/organizers/:id/reject (body { reason })
Event	GET /admin/events, GET /admin/events/:id, POST /admin/events/:id/approve, POST /admin/events/:id/reject (body { reason })
Tiket (baca)	GET /admin/events/:event_id/tickets
6. Halaman yang bisa dibuat sekarang
Beranda dan daftar event: pencarian q, filter kota, kategori, dan tanggal, dengan pagination.
Detail event: info event, venue, dan daftar tiket dengan badge sale_status.
Register dan login, serta profil dari /auth/me.
Dashboard organizer: profil dan verifikasi, venue, event (buat, edit, submit, batalkan), dan kategori tiket.
Dashboard admin: antrean verifikasi organizer dan moderasi event.

Pembagian halaman berdasarkan user.roles:

customer: beranda, detail event, profil.
organizer: ditambah dashboard organizer.
super_admin: dashboard admin.
gate_staff: belum ada halaman di web (scanner ada di aplikasi mobile).
7. Belum tersedia (jangan dibuat dulu)
Order, checkout, pembayaran, dan riwayat transaksi.
E-ticket dan QR code, serta check-in.
Upload gambar (poster event) dan upload file dokumen verifikasi. Saat ini dokumen hanya metadata (nama file dan jenis).
Refund, notifikasi, dan analitik.
Ulasan dan testimoni.
Lupa password, ganti password, dan verifikasi email.

Untuk area ini, buat komponen kerangka yang jelas ditandai "segera hadir" jika diperlukan, tapi jangan memanggil endpoint yang belum ada.

8. Menjalankan backend sendiri (opsional)

Prasyarat: akses repo (private, minta ditambahkan sebagai collaborator), Go (1.25 atau lebih baru), Docker Desktop, dan tool migrate (go install -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@latest).

Clone repo, lalu salin .env.example menjadi .env dan isi nilainya:
APP_ENV=development
APP_PORT=8080
DB_HOST=localhost
DB_PORT=5434
DB_USER=tiquet
DB_PASSWORD=<password lokal pilihanmu>
DB_NAME=tiquet_db
DB_SSLMODE=disable
JWT_SECRET=<teks acak minimal 32 karakter>
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=168h
SEED_ADMIN_EMAIL=<email admin lokalmu>
SEED_ADMIN_PASSWORD=<password admin lokal, minimal 8 karakter>
CORS_ALLOWED_ORIGINS=http://localhost:3000

(CORS_ALLOWED_ORIGINS wajib diisi agar FE bisa memanggil backend langsung dari browser.) 2. Jalankan database: docker compose up -d. Jika port 5434 bentrok di komputermu, ubah DB_PORT. 3. Jalankan migrasi (perintah persisnya ada di README.md repo, bagian menjalankan project), lalu cek hasilnya sampai versi terbaru. 4. (Opsional) buat akun admin lokal: go run ./cmd/seedadmin. 5. Jalankan server: go run ./cmd/api, lalu cek http://localhost:8080/api/v1/health dan http://localhost:8080/swagger/index.html.

Data uji: daftarkan akun sendiri lewat /auth/register. Event dan tiket baru tampil di publik setelah organizer diverifikasi admin dan event di-approve admin. Untuk mencobanya, gunakan akun admin lokalmu sendiri dan Swagger UI.

9. Prompt awal untuk AI agent frontend (salin dan tempel)
text
Kamu bekerja di project Next.js (TypeScript) yang akan memakai backend Tiquet API.
Baca dahulu FE_INTEGRATION_GUIDE.md di repo ini dan patuhi bagian "Aturan untuk AI agent".
Sumber kebenaran API adalah Swagger di http://localhost:8080/swagger/doc.json. Jangan mengarang endpoint atau field.

TUGAS 1 (fondasi, jangan mengerjakan halaman lain):
1) Aktifkan akses langsung via CORS sesuai bagian 2B: isi .env.local dengan API_UPSTREAM_URL=http://localhost:8080 dan NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1 (jangan commit .env.local).
2) Buat lib/api.ts (klien fetch dengan refresh token single-flight seperti contoh di bagian 3) dan lib/types.ts berisi tipe ApiSuccess, ApiError, Role, User, LoginData, serta tipe lain yang kamu verifikasi dari Swagger.
3) Buat halaman register dan login yang memakai klien tersebut, menampilkan pesan error dari backend (message dan error.details untuk 422), serta menangani 409 dan 429.
4) Buat halaman daftar event publik (GET /events) dengan pencarian q, filter city dan category, serta pagination; dan halaman detail event (GET /events/:id dan GET /events/:id/tickets) dengan badge sale_status.
5) Format harga dan waktu memakai helper di bagian 1.
Setelah selesai: jalankan npm run lint dan npm run build, lalu laporkan file yang dibuat, endpoint yang dipakai, dan hal yang kamu temukan berbeda antara dokumen ini dan Swagger. Jangan mengerjakan dashboard organizer/admin, checkout, atau fitur di bagian 7.