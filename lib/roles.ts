import type { Role, SessionUser } from "@/types/user";

/**
 * Prioritas role saat user punya lebih dari satu role.
 *
 * Backend mengambil roles lewat `array_agg` tanpa `ORDER BY`, jadi urutan
 * `roles[0]` tidak bisa dijadikan acuan role utama.
 */
const ROLE_PRIORITY: readonly Role[] = [
  "super_admin",
  "organizer",
  "gate_staff",
  "customer",
];

/** Halaman utama tiap role setelah login. */
export const roleHome: Record<Role, string> = {
  customer: "/events",
  organizer: "/organizer",
  super_admin: "/admin",
  gate_staff: "/dashboard",
};

type RoleHolder = Pick<SessionUser, "role" | "roles">;

/** Area privat tiap role staff. Halaman publik tetap boleh diakses customer. */
const staffAreas: readonly { role: Role; prefixes: readonly string[] }[] = [
  { role: "organizer", prefixes: ["/organizer"] },
  { role: "super_admin", prefixes: ["/admin"] },
  { role: "gate_staff", prefixes: ["/dashboard", "/scan", "/gate"] },
];

function normalizePath(path: string): string {
  return path.split(/[?#]/, 1)[0] ?? "";
}

function matchesArea(path: string, area: string): boolean {
  return path === area || path.startsWith(`${area}/`);
}

function areasForRole(role: Role): readonly string[] {
  return staffAreas.find((entry) => entry.role === role)?.prefixes ?? [];
}

/** Pilih role utama dari daftar role, mengabaikan urutan kiriman backend. */
export function resolvePrimaryRole(roles?: readonly Role[] | null): Role {
  if (!roles?.length) return "customer";
  for (const role of ROLE_PRIORITY) {
    if (roles.includes(role)) return role;
  }
  return roles[0];
}

export function getPrimaryRole(user: RoleHolder | null | undefined): Role {
  if (!user) return "customer";
  const roles = [user.role, ...(user.roles ?? [])].filter(Boolean) as Role[];
  return resolvePrimaryRole(roles);
}

export function hasRole(
  user: RoleHolder | null | undefined,
  role: Role,
): boolean {
  return Boolean(user && (user.role === role || user.roles?.includes(role)));
}

export function roleHomePath(user: RoleHolder | null | undefined): string {
  return roleHome[getPrimaryRole(user)] ?? roleHome.customer;
}

/** Hanya path relatif yang aman (bukan URL absolut/protocol-relative). */
export function safeNextPath(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
  return /^\/[^\s\\]*$/.test(raw) ? raw : "";
}

/** Validasi `next` agar tidak dipakai untuk keluar dari area role. */
export function isNextAllowedForRole(
  next: string,
  user: RoleHolder,
): boolean {
  const role = getPrimaryRole(user);
  const path = normalizePath(next);

  // Beranda/auth bukan tujuan pasca-login; pakai halaman utama role.
  if (!path || path === "/" || path === "/login" || path === "/register") {
    return false;
  }

  if (role === "customer") {
    return !staffAreas.some((entry) =>
      entry.prefixes.some((area) => matchesArea(path, area)),
    );
  }

  return areasForRole(role).some((area) => matchesArea(path, area));
}

/**
 * Tujuan pasca-login: `next` dihormati hanya jika sesuai area role.
 * Selain itu pakai halaman utama role supaya organizer tidak terlempar
 * ke halaman customer karena `next=/events` (atau sejenisnya).
 */
export function resolvePostLoginPath(
  next: unknown,
  user: RoleHolder,
): string {
  const candidate = safeNextPath(next);
  if (candidate && isNextAllowedForRole(candidate, user)) return candidate;
  return roleHomePath(user);
}

/** Pastikan `role` tersimpan konsisten dengan daftar `roles`. */
export function withPrimaryRole(user: SessionUser): SessionUser {
  const role = getPrimaryRole(user);
  return role === user.role ? user : { ...user, role };
}
