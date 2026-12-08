# Alur Foldering & Routing

Dokumen ini menjelaskan struktur folder Next.js App Router yang dipakai project ini,
alur render tiap area, dan aturan saat menambah halaman/fitur baru.

## 1. Prinsip dasar

- Folder di dalam tanda kurung, misalnya `(public)`, `(app)`, `(auth)`, adalah **route group**.
  Nama group **tidak muncul di URL**.
- URL ditentukan oleh nama folder literal di dalam group.
- `(public)` berisi halaman yang boleh diakses tanpa login.
- `(app)` menandai area terproteksi. Guard dan shell tetap berada di layout masing-masing role.
- Group sengaja dibuat bersarang agar layout tidak saling bocor. Contoh: halaman auth tidak
  boleh mewarisi navbar/footer publik.

## 2. Struktur folder

```text
tiquet-frontend/
├─ app/
│  ├─ layout.tsx                    # Root layout + AuthProvider
│  ├─ globals.css
│  ├─ not-found.tsx
│  ├─ (public)/                     # URL tanpa prefix, boleh tanpa login
│  │  ├─ (site)/                    # Layout navbar + footer publik
│  │  │  ├─ layout.tsx
│  │  │  ├─ error.tsx
│  │  │  ├─ page.tsx                # "/"
│  │  │  └─ events/
│  │  │     ├─ loading.tsx
│  │  │     ├─ page.tsx             # "/events"
│  │  │     └─ [id]/
│  │  │        ├─ page.tsx          # "/events/:id"
│  │  │        └─ tickets/page.tsx  # "/events/:id/tickets"
│  │  ├─ (auth)/                    # Layout auth (split screen)
│  │  │  ├─ layout.tsx
│  │  │  ├─ login/page.tsx          # "/login"
│  │  │  ├─ register/page.tsx       # "/register"
│  │  │  └─ forgot-password/page.tsx
│  │  └─ auth/page.tsx              # "/auth" -> redirect "/login"
│  └─ (app)/                        # Protected area (URL tanpa prefix)
│     ├─ (customer)/
│     │  └─ (member)/               # Layout customer + guard
│     │     ├─ layout.tsx
│     │     ├─ loading.tsx
│     │     ├─ checkout/[orderId]/...
│     │     ├─ orders/...
│     │     ├─ tickets/...
│     │     ├─ profile/page.tsx
│     │     └─ settings/page.tsx
│     ├─ (organizer)/               # Layout + guard organizer
│     │  ├─ layout.tsx
│     │  ├─ error.tsx
│     │  └─ organizer/...
│     ├─ (admin)/                   # Layout + guard super_admin
│     │  ├─ layout.tsx
│     │  ├─ error.tsx
│     │  └─ admin/...
│     └─ (gate)/                    # Layout + guard gate_staff
│        ├─ layout.tsx
│        ├─ dashboard/page.tsx
│        ├─ scan/page.tsx
│        └─ gate/profile/page.tsx
├─ components/
│  ├─ auth/                         # ClientAuthGuard
│  ├─ forms/                        # Login, register, forgot password
│  ├─ layout/                       # Navbar, footer, shell dashboard/customer
│  ├─ providers/                    # AuthProvider, health banner
│  ├─ ui/                           # Primitive UI
│  └─ <domain>/                     # event, organizer, admin, gate, ticket, profile, dll.
├─ config/
│  ├─ routes.ts                     # Sumber kebenaran URL domain
│  ├─ navigation.ts                 # Menu sidebar per role
│  └─ site.ts
├─ lib/
│  ├─ api.ts                        # Wrapper fetch + token + handler 401
│  ├─ roles.ts                      # Prioritas role + redirect pasca-login
│  ├─ constants.ts
│  └─ utils.ts
├─ services/                        # Satu file per domain backend
└─ types/                           # Kontrak tipe TypeScript
```

## 3. Pemetaan folder ke URL

| Folder | URL |
|---|---|
| `app/(public)/(site)/page.tsx` | `/` |
| `app/(public)/(site)/events/page.tsx` | `/events` |
| `app/(public)/(site)/events/[id]/page.tsx` | `/events/:id` |
| `app/(public)/(auth)/login/page.tsx` | `/login` |
| `app/(public)/(auth)/register/page.tsx` | `/register` |
| `app/(public)/auth/page.tsx` | `/auth` (redirect) |
| `app/(app)/(customer)/(member)/tickets/page.tsx` | `/tickets` |
| `app/(app)/(organizer)/organizer/page.tsx` | `/organizer` |
| `app/(app)/(admin)/admin/page.tsx` | `/admin` |
| `app/(app)/(gate)/dashboard/page.tsx` | `/dashboard` |

## 4. Alur render halaman

### 4.1 Public site

```text
URL / atau /events
  → app/layout.tsx (AuthProvider)
  → app/(public)/(site)/layout.tsx (Navbar + Footer)
  → page.tsx
  → komponen landing/event
```

### 4.2 Auth

```text
URL /login
  → app/layout.tsx
  → app/(public)/(auth)/layout.tsx (split screen)
  → LoginForm
  → loginRequest (services/authServices.ts)
  → setUser + save token
  → resolvePostLoginPath (lib/roles.ts)
```

`next` pada URL login hanya dipakai jika masih berada di area role user. Organizer selalu
diarahkan ke `/organizer`, customer ke `/events`, admin ke `/admin`, dan gate staff ke
`/dashboard`.

### 4.3 Customer member

```text
URL /tickets, /orders, /profile, /settings, /checkout/:orderId
  → app/layout.tsx
  → app/(app)/(customer)/(member)/layout.tsx
      → cek token + user dari AuthProvider
      → belum login: /login?next=<path>
  → page.tsx (client component)
  → useAuth / services/<domain>Services.ts
```

### 4.4 Organizer / Admin / Gate

```text
URL /organizer/* | /admin/* | /dashboard | /scan
  → app/layout.tsx
  → layout role: (organizer) | (admin) | (gate)
      → cek role dengan hasRole()
      → belum login: /login?next=<path>
      → role salah: roleHomePath(user)
  → DashboardShell (sidebar + navbar)
  → page.tsx
```

### 4.5 Redirect lama

`/auth` tetap tersedia sebagai halaman redirect ke `/login` untuk kompatibilitas link lama.

## 5. Alur data & session

```text
page / component
  → services/<domain>Services.ts
  → lib/api.ts
  → backend /api/v1

page / layout
  → useAuth() (components/providers/auth-provider.tsx)
  → localStorage: token + data user
  → lib/roles.ts untuk role utama dan tujuan redirect
```

Aturan:

- Tidak ada `fetch` langsung dari page/component.
- Semua request lewat `lib/api.ts`.
- Token dan data user disimpan di `localStorage`; backend tetap otoritas akhir.
- Role utama ditentukan prioritas `super_admin > organizer > gate_staff > customer`,
  bukan `roles[0]`.

Catatan adaptasi: project ini tidak memakai route handler `app/api` untuk proxy. Browser
memanggil `NEXT_PUBLIC_API_URL` langsung (CORS) atau memakai fallback rewrite dari
`next.config.ts`. Project ini juga tidak memakai satu dynamic route `modules/[key]`;
setiap fitur punya halaman sendiri di group role yang sesuai.

## 6. Cara implementasi fitur baru

### A. Halaman publik baru

1. Buat `app/(public)/(site)/<slug>/page.tsx` bila memakai navbar/footer publik.
2. Tambahkan `metadata` bila perlu.
3. Jangan menaruh guard login di halaman publik.

### B. Halaman auth baru

1. Buat `app/(public)/(auth)/<slug>/page.tsx`.
2. Layout auth otomatis dipakai; jangan pindahkan ke `(site)` agar tampilan tidak berubah.

### C. Halaman customer terproteksi

1. Buat page di `app/(app)/(customer)/(member)/<slug>/page.tsx`.
2. Guard dan shell customer otomatis dari layout `(member)`.
3. Gunakan `useAuth()` untuk data user dan service untuk data backend.

### D. Halaman organizer / admin / gate

1. Buat page di group role yang sesuai:
   - `app/(app)/(organizer)/organizer/...`
   - `app/(app)/(admin)/admin/...`
   - `app/(app)/(gate)/...`
2. Tambahkan menu di `config/navigation.ts` (sidebar) atau `session-menu`/`navbar` bila perlu.
3. Pastikan `href` menu menunjuk route yang benar-benar ada.

### E. Endpoint / service baru

1. Tambahkan fungsi di `services/<domain>Services.ts`.
2. Tambahkan tipe request/response di `types/`.
3. Panggil dari page/component, bukan `fetch` langsung.
4. Ikuti [`POLA-FETCH-DAN-KEAMANAN.md`](POLA-FETCH-DAN-KEAMANAN.md).

## 7. Aturan link

- Link internal memakai `next/link`.
- Komponen yang memakai hook/event handler wajib `"use client"`.
- URL sebaiknya diambil dari `config/routes.ts`. Jika route belum ada di sana, tambahkan dulu.
- Semua `href` harus menunjuk route yang ada atau anchor yang benar-benar ada di halaman.
  Anchor landing yang tersedia: `/#keunggulan`, `/#cara-kerja`, `/#event`, `/#organizer`, `/#faq`.
- Saat ini link `/terms`, `/privacy`, dan `/contact` belum memiliki halaman. Tambahkan
  halamannya di `app/(public)/(site)/...` atau arahkan ke anchor/mailto yang valid.

## 8. Catatan penting

- Jangan menghapus atau memindahkan `layout.tsx` tanpa memindahkan page satu group.
  Layout menentukan guard, shell, dan tampilan.
- Route group boleh bersarang. `(public)/(site)` dan `(public)/(auth)` tidak saling mewarisi
  layout karena berada di group berbeda.
- Menambah route group baru tidak mengubah URL. Perubahan URL hanya terjadi bila nama folder
  literal diubah.
- Setelah memindahkan file, jalankan `npm run lint` dan `npm run build`.
