export interface NavItem {
  href: string;
  label: string;
  icon:
    | "dashboard"
    | "events"
    | "ticket"
    | "orders"
    | "verification"
    | "report"
    | "transaction"
    | "refund"
    | "team"
    | "payout"
    | "users"
    | "organizers"
    | "moderation"
    | "activity"
    | "settings";
}

/** Satu kategori menu di sidebar. Grup bisa dibuka/tutup. */
export interface NavGroup {
  id: string;
  title: string;
  icon: NavItem["icon"];
  items: NavItem[];
}

export const organizerNavGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Dashboard",
    icon: "dashboard",
    items: [{ href: "/organizer", label: "Ringkasan", icon: "dashboard" }],
  },
  {
    id: "event",
    title: "Event & Venue",
    icon: "events",
    items: [
      { href: "/organizer/events", label: "Event", icon: "events" },
      { href: "/organizer/venues", label: "Venue", icon: "events" },
    ],
  },
  {
    id: "penjualan",
    title: "Penjualan & Dana",
    icon: "report",
    items: [
      { href: "/organizer/reports", label: "Laporan Penjualan", icon: "report" },
      { href: "/organizer/transactions", label: "Transaksi", icon: "transaction" },
      { href: "/organizer/payouts", label: "Pencairan Dana", icon: "payout" },
    ],
  },
  {
    id: "tim",
    title: "Tim & Verifikasi",
    icon: "team",
    items: [
      { href: "/organizer/team", label: "Tim & Petugas", icon: "team" },
      { href: "/organizer/verification", label: "Verifikasi", icon: "verification" },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan",
    icon: "settings",
    items: [{ href: "/organizer/settings", label: "Pengaturan", icon: "settings" }],
  },
];

export const organizerNav: NavItem[] = organizerNavGroups.flatMap((group) => group.items);

export const adminNavGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Dashboard",
    icon: "dashboard",
    items: [{ href: "/admin", label: "Ringkasan", icon: "dashboard" }],
  },
  {
    id: "pengguna",
    title: "Pengguna & EO",
    icon: "users",
    items: [
      { href: "/admin/users", label: "Pengguna", icon: "users" },
      { href: "/admin/organizers", label: "Verifikasi EO", icon: "organizers" },
    ],
  },
  {
    id: "event",
    title: "Event",
    icon: "moderation",
    items: [{ href: "/admin/events", label: "Moderasi Event", icon: "moderation" }],
  },
  {
    id: "keuangan",
    title: "Keuangan",
    icon: "transaction",
    items: [
      { href: "/admin/transactions", label: "Transaksi", icon: "transaction" },
      { href: "/admin/refunds", label: "Refund", icon: "refund" },
      { href: "/admin/payouts", label: "Pencairan Dana", icon: "payout" },
    ],
  },
  {
    id: "sistem",
    title: "Sistem",
    icon: "settings",
    items: [
      { href: "/admin/activity", label: "Aktivitas", icon: "activity" },
      { href: "/admin/settings", label: "Kebijakan", icon: "settings" },
    ],
  },
];

export const adminNav: NavItem[] = adminNavGroups.flatMap((group) => group.items);

export const gateNavGroups: NavGroup[] = [
  {
    id: "utama",
    title: "Dashboard",
    icon: "dashboard",
    items: [{ href: "/dashboard", label: "Ringkasan Gate", icon: "dashboard" }],
  },
  {
    id: "operasional",
    title: "Operasional",
    icon: "ticket",
    items: [{ href: "/scan", label: "Scan Tiket", icon: "ticket" }],
  },
];

export const gateNav: NavItem[] = gateNavGroups.flatMap((group) => group.items);

export const customerNav: NavItem[] = [
  { href: "/events", label: "Events", icon: "events" },
  { href: "/tickets", label: "Tiket Saya", icon: "ticket" },
  { href: "/orders", label: "Riwayat", icon: "orders" },
];
