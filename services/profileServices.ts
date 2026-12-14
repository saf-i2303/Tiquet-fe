import {
  eventStatusMeta,
  orderStatusMeta,
  organizerStatusMeta,
  type Tone,
} from "@/lib/constants";
import { api, getAccessToken, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import { PREVIEW_MODE } from "@/lib/preview";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/utils";
import {
  getAdminAnalyticsOverview,
  getAdminAnalyticsSales,
  getAllEvents,
  getPendingOrganizers,
  getPlatformStats,
} from "@/services/adminServices";
import { getCurrentUser, toSessionUser } from "@/services/authServices";
import { getCheckInAnalytics, getCheckInSummary, getGateEvents } from "@/services/checkin.service";
import { listEvents } from "@/services/eventServices";
import { listOrders } from "@/services/order.service";
import {
  getOrganizerAnalyticsOverview,
  getOrganizerAnalyticsSales,
  getOrganizerEvents,
  getOrganizerProfile,
  listStaff,
  type StaffRecord,
} from "@/services/organizerServices";
import type { EventWithStats } from "@/types/event";
import type { Role, SessionUser } from "@/types/user";

export type ProfileStatTone = "navy" | "gold" | "blue";

export type ProfileStatIcon =
  | "orders"
  | "paid"
  | "pending"
  | "wallet"
  | "events"
  | "published"
  | "team"
  | "verified"
  | "scan"
  | "today"
  | "valid"
  | "review"
  | "organizers"
  | "moderation";

export interface ProfileStat {
  label: string;
  value: string | number;
  hint?: string;
  tone: ProfileStatTone;
  icon: ProfileStatIcon;
}

export interface ProfileActivity {
  id: string;
  title: string;
  subtitle?: string;
  meta?: string;
  status?: string;
  statusTone?: Tone;
  href?: string;
}

export interface ProfileChartPoint {
  label: string;
  value: number;
}

export interface ProfileDonutSlice {
  label: string;
  value: number;
  color: string;
}

export interface ProfileCharts {
  trend: ProfileChartPoint[];
  trendIsCurrency: boolean;
  donut: ProfileDonutSlice[];
  donutIsCurrency: boolean;
}

export interface ProfileInsights {
  stats: ProfileStat[];
  activities: ProfileActivity[];
  activityTitle: string;
  activityHref?: string;
  activityHrefLabel?: string;
  notice?: string;
  charts: ProfileCharts;
  source: "backend" | "local" | "preview";
}

const EMPTY_CHARTS: ProfileCharts = {
  trend: [],
  trendIsCurrency: true,
  donut: [],
  donutIsCurrency: false,
};

const CHART_PALETTE = ["#2563eb", "#be123c", "#6d28d9", "#0f766e", "#c2410c", "#0f172a"];

const monthShort = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { month: "short" }).format(new Date(value));

/** Agregasi nilai per bulan, urut kronologis. */
function monthlyPoints(
  entries: { date: string; value: number }[],
): ProfileChartPoint[] {
  const buckets = new Map<string, { time: number; label: string; value: number }>();

  for (const entry of entries) {
    const date = new Date(entry.date);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const bucket = buckets.get(key) ?? {
      time: new Date(date.getFullYear(), date.getMonth(), 1).getTime(),
      label: monthShort(entry.date),
      value: 0,
    };
    bucket.value += entry.value;
    buckets.set(key, bucket);
  }

  return [...buckets.values()]
    .sort((a, b) => a.time - b.time)
    .map((bucket) => ({ label: bucket.label, value: bucket.value }));
}

/** Donut status order dari total overview (lunas vs belum lunas). */
function orderStatusSlices(paidOrders: number, totalOrders: number): ProfileDonutSlice[] {
  const unpaid = Math.max(0, totalOrders - paidOrders);
  return [
    { label: "Lunas", value: paidOrders, color: "#047857" },
    { label: "Belum lunas", value: unpaid, color: "#fbbf24" },
  ].filter((slice) => slice.value > 0);
}

export interface AccountRecordResult {
  user: SessionUser;
  source: "database" | "local";
}

type InsightAccount = Partial<Pick<SessionUser, "id" | "organizerId">>;

function statusMeta(
  map: Record<string, { label: string; tone: Tone }>,
  value?: string,
) {
  const found = value ? map[value] : undefined;
  return {
    label: found?.label ?? value ?? "-",
    tone: found?.tone ?? ("slate" as Tone),
  };
}

/**
 * Ambil data akun terbaru dari tabel users lewat GET /auth/me.
 * Phone/city sengaja dipertahankan karena kolom itu belum ada di backend
 * dan hanya disimpan di perangkat.
 */
export async function fetchAccountRecord(
  session: SessionUser | null,
): Promise<AccountRecordResult | null> {
  if (PREVIEW_MODE || !session) return null;
  if (!(await getAccessToken())) return null;

  try {
    const fresh = toSessionUser(await getCurrentUser());
    return {
      user: {
        ...session,
        ...fresh,
        phone: session.phone,
        city: session.city,
        organizerId: session.organizerId ?? fresh.organizerId,
      },
      source: "database",
    };
  } catch {
    return null;
  }
}

function emptyInsights(role: Role): ProfileInsights {
  const stats: Record<Role, ProfileStat[]> = {
    customer: [
      { label: "Total pesanan", value: 0, tone: "navy", icon: "orders" },
      { label: "Pesanan lunas", value: 0, tone: "gold", icon: "paid" },
      { label: "Menunggu bayar", value: 0, tone: "blue", icon: "pending" },
      { label: "Total belanja", value: formatRupiah(0), tone: "gold", icon: "wallet" },
    ],
    organizer: [
      { label: "Total event", value: 0, tone: "navy", icon: "events" },
      { label: "Event tayang", value: 0, tone: "gold", icon: "published" },
      { label: "Anggota tim", value: 0, tone: "blue", icon: "team" },
      { label: "Verifikasi EO", value: "-", tone: "gold", icon: "verified" },
    ],
    gate_staff: [
      { label: "Total scan", value: 0, tone: "navy", icon: "scan" },
      { label: "Scan hari ini", value: 0, tone: "blue", icon: "today" },
      { label: "Check-in valid", value: 0, tone: "gold", icon: "valid" },
      { label: "Perlu tinjau", value: 0, tone: "gold", icon: "review" },
    ],
    super_admin: [
      { label: "EO terdaftar", value: 0, tone: "navy", icon: "organizers" },
      { label: "EO pending", value: 0, tone: "gold", icon: "verified" },
      { label: "Event tayang", value: 0, tone: "blue", icon: "published" },
      { label: "Event pending", value: 0, tone: "gold", icon: "moderation" },
    ],
  };

  return {
    stats: stats[role],
    activities: [],
    activityTitle: "Aktivitas akun",
    charts: EMPTY_CHARTS,
    notice: PREVIEW_MODE
      ? "Mode preview aktif: ringkasan menampilkan nilai kosong karena tidak memanggil API."
      : "Ringkasan tersedia setelah sesi login terbaca.",
    source: PREVIEW_MODE ? "preview" : "local",
  };
}

async function customerInsights(): Promise<ProfileInsights> {
  const [result, eventList] = await Promise.all([
    listOrders({ page: 1, limit: 8 }).catch(() => null),
    listEvents({ limit: 100 }).catch(() => null),
  ]);
  const orders = result?.items ?? [];
  const paid = orders.filter((order) => order.status === "paid");
  const pending = orders.filter((order) => order.status === "pending");
  const spent = paid.reduce((total, order) => total + order.total, 0);

  const categoryByEvent = new Map(
    (eventList?.items ?? []).map(
      (event) => [event.id, event.category?.name ?? "Lainnya"] as const,
    ),
  );
  const categoryTotals = new Map<string, number>();
  for (const order of paid) {
    const label = categoryByEvent.get(order.eventId) ?? "Lainnya";
    categoryTotals.set(label, (categoryTotals.get(label) ?? 0) + order.total);
  }
  const categoryDonut: ProfileDonutSlice[] = [...categoryTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], index) => ({
      label,
      value,
      color: CHART_PALETTE[index % CHART_PALETTE.length],
    }));

  return {
    charts: {
      trend: monthlyPoints(
        paid.map((order) => ({ date: order.createdAt, value: order.total })),
      ),
      trendIsCurrency: true,
      donut: categoryDonut,
      donutIsCurrency: true,
    },
    stats: [
      {
        label: "Total pesanan",
        value: result?.pagination?.total_items ?? orders.length,
        hint: "Semua status",
        tone: "navy",
        icon: "orders",
      },
      {
        label: "Pesanan lunas",
        value: paid.length,
        hint: "Dari 8 pesanan terbaru",
        tone: "gold",
        icon: "paid",
      },
      {
        label: "Menunggu bayar",
        value: pending.length,
        hint: "Perlu tindak lanjut",
        tone: "blue",
        icon: "pending",
      },
      {
        label: "Total belanja",
        value: formatRupiah(spent),
        hint: "Dari pesanan lunas terbaru",
        tone: "gold",
        icon: "wallet",
      },
    ],
    activities: orders.slice(0, 5).map((order) => {
      const status = statusMeta(orderStatusMeta, order.status);
      return {
        id: order.id,
        title: order.eventTitle,
        subtitle: `${formatDate(order.createdAt)} · ${order.items.length} tiket`,
        meta: formatRupiah(order.total),
        status: status.label,
        statusTone: status.tone,
        href: `/orders/${order.id}`,
      };
    }),
    activityTitle: "Pesanan terbaru",
    activityHref: "/orders",
    activityHrefLabel: "Lihat semua",
    notice:
      "Ringkasan dihitung dari 8 pesanan terakhir. Refund dapat diajukan dari halaman Riwayat refund.",
    source: "backend",
  };
}

async function organizerInsights(account: InsightAccount): Promise<ProfileInsights> {
  const [profile, events, staff, overview, sales] = await Promise.all([
    getOrganizerProfile().catch(() => null),
    getOrganizerEvents(account.organizerId ?? "").catch(() => [] as EventWithStats[]),
    listStaff().catch(() => [] as StaffRecord[]),
    getOrganizerAnalyticsOverview().catch(() => undefined),
    getOrganizerAnalyticsSales({ groupBy: "month" }).catch(() => ({ series: [] })),
  ]);

  const verification = statusMeta(organizerStatusMeta, profile?.verification_status);
  const published = events.filter((event) => event.status === "published").length;
  const activeStaff = staff.filter(
    (member) => !member.status || member.status === "active",
  ).length;

  const activities: ProfileActivity[] = [
    ...(profile
      ? [
          {
            id: `verification-${profile.id}`,
            title: `Verifikasi ${profile.name}`,
            subtitle: "Status terkini profil organizer",
            meta: profile.verified_at ? formatDate(profile.verified_at) : undefined,
            status: verification.label,
            statusTone: verification.tone,
            href: "/organizer/profile",
          },
        ]
      : []),
    ...events.slice(0, 4).map((event) => {
      const status = statusMeta(eventStatusMeta, event.status);
      return {
        id: event.id,
        title: event.title,
        subtitle: "Event organizer",
        meta: event.date ? formatDate(event.date) : undefined,
        status: status.label,
        statusTone: status.tone,
        href: `/organizer/events/${event.id}`,
      };
    }),
  ];

  return {
    charts: {
      trend: sales.series.map((point) => ({
        label: monthShort(point.date),
        value: point.revenue,
      })),
      trendIsCurrency: true,
      donut: orderStatusSlices(
        overview?.paid_orders ?? 0,
        overview?.orders ?? 0,
      ),
      donutIsCurrency: false,
    },
    stats: [
      {
        label: "Total event",
        value: events.length,
        hint: "Event yang dibuat",
        tone: "navy",
        icon: "events",
      },
      {
        label: "Event tayang",
        value: published,
        hint: "Status published",
        tone: "gold",
        icon: "published",
      },
      {
        label: "Anggota tim",
        value: activeStaff,
        hint: `Dari ${staff.length} akun`,
        tone: "blue",
        icon: "team",
      },
      {
        label: "Verifikasi EO",
        value: verification.label,
        hint: profile?.verified_at ? formatDate(profile.verified_at) : "Belum diverifikasi",
        tone: "gold",
        icon: "verified",
      },
    ],
    activities,
    activityTitle: "Aktivitas organizer",
    activityHref: "/organizer/events",
    activityHrefLabel: "Kelola event",
    notice:
      "Pendapatan dan check-in dihitung dari modul analytics backend; pencairan dana dapat diajukan dari menu Keuangan.",
    source: "backend",
  };
}

async function gateInsights(): Promise<ProfileInsights> {
  const events = await getGateEvents().catch(() => []);
  const summaries = await Promise.all(
    events.map(async (event) => ({
      event,
      summary: await getCheckInSummary(event.id).catch(() => ({
        total: 0,
        checkedIn: 0,
        remaining: 0,
        voided: 0,
      })),
    })),
  );

  const total = summaries.reduce((count, item) => count + item.summary.total, 0);
  const checkedIn = summaries.reduce((count, item) => count + item.summary.checkedIn, 0);
  const needsReview = summaries.reduce(
    (count, item) => count + item.summary.voided,
    0,
  );
  const remaining = summaries.reduce(
    (count, item) => count + item.summary.remaining,
    0,
  );

  const primaryEvent = events[0];
  const analytics = primaryEvent
    ? await getCheckInAnalytics(primaryEvent.id, { groupBy: "hour" }).catch(() => [])
    : [];
  const hourlyBuckets = new Map<string, number>();
  for (const point of analytics) {
    const date = new Date(point.date);
    if (Number.isNaN(date.getTime())) continue;
    const label = `${String(date.getUTCHours()).padStart(2, "0")}:00`;
    hourlyBuckets.set(label, (hourlyBuckets.get(label) ?? 0) + point.count);
  }

  return {
    charts: {
      trend: [...hourlyBuckets.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([label, value]) => ({ label, value })),
      trendIsCurrency: false,
      donut: [
        { label: "Sudah check-in", value: checkedIn, color: "#047857" },
        { label: "Belum check-in", value: remaining, color: "#fbbf24" },
        { label: "Void", value: needsReview, color: "#f87171" },
      ].filter((slice) => slice.value > 0),
      donutIsCurrency: false,
    },
    stats: [
      {
        label: "Total tiket",
        value: total,
        hint: "Event gate aktif",
        tone: "navy",
        icon: "scan",
      },
      {
        label: "Event gate",
        value: events.length,
        tone: "blue",
        icon: "today",
      },
      {
        label: "Check-in valid",
        value: checkedIn,
        tone: "gold",
        icon: "valid",
      },
      {
        label: "Perlu tinjau",
        value: needsReview,
        hint: "Tiket void / tidak valid",
        tone: "gold",
        icon: "review",
      },
    ],
    activities: summaries.slice(0, 5).map(({ event, summary }) => ({
      id: event.id,
      title: event.title,
      subtitle: event.venueName ?? "Gate check-in",
      meta: formatDateTime(event.startAt),
      status: `${summary.checkedIn}/${summary.total} check-in`,
      statusTone: "green" as Tone,
      href: "/scan",
    })),
    activityTitle: "Event gate aktif",
    activityHref: "/dashboard",
    activityHrefLabel: "Dashboard scan",
    source: "backend",
  };
}

async function adminInsights(): Promise<ProfileInsights> {
  const [platform, pending, events, overview, sales] = await Promise.all([
    getPlatformStats().catch(() => null),
    getPendingOrganizers().catch(() => []),
    getAllEvents().catch(() => [] as EventWithStats[]),
    getAdminAnalyticsOverview().catch(() => undefined),
    getAdminAnalyticsSales({ groupBy: "month" }).catch(() => ({ series: [] })),
  ]);

  const activities: ProfileActivity[] = [
    ...pending.slice(0, 3).map((organizer) => ({
      id: `org-${organizer.id}`,
      title: organizer.name,
      subtitle: "Verifikasi organizer menunggu",
      meta: organizer.joinedAt ? formatDate(organizer.joinedAt) : undefined,
      status: "Menunggu",
      statusTone: "amber" as Tone,
      href: `/admin/organizers/${organizer.id}`,
    })),
    ...events.slice(0, 3).map((event) => {
      const status = statusMeta(eventStatusMeta, event.status);
      return {
        id: `event-${event.id}`,
        title: event.title,
        subtitle: "Event terbaru",
        meta: event.date ? formatDate(event.date) : undefined,
        status: status.label,
        statusTone: status.tone,
        href: `/admin/events/${event.id}`,
      };
    }),
  ];

  return {
    charts: {
      trend: sales.series.map((point) => ({
        label: monthShort(point.date),
        value: point.revenue,
      })),
      trendIsCurrency: true,
      donut: orderStatusSlices(
        overview?.paid_orders ?? 0,
        overview?.orders ?? 0,
      ),
      donutIsCurrency: false,
    },
    stats: [
      {
        label: "EO terdaftar",
        value: platform?.totalOrganizers ?? 0,
        tone: "navy",
        icon: "organizers",
      },
      {
        label: "EO pending",
        value: platform?.pendingOrganizers ?? pending.length,
        tone: "gold",
        icon: "verified",
      },
      {
        label: "Event tayang",
        value: platform?.publishedEvents ?? 0,
        tone: "blue",
        icon: "published",
      },
      {
        label: "Event pending",
        value: platform?.pendingEvents ?? 0,
        tone: "gold",
        icon: "moderation",
      },
    ],
    activities,
    activityTitle: "Antrean & aktivitas terbaru",
    activityHref: "/admin/organizers",
    activityHrefLabel: "Moderasi EO",
    notice:
      "Manajemen pengguna, refund, pencairan, dan audit log tersedia di menu admin terkait.",
    source: "backend",
  };
}

/** PUT /api/v1/users/me — hanya nama lengkap yang dapat diubah pengguna. */
export async function updateCurrentUserProfile(fullName: string): Promise<SessionUser> {
  const response = await api.put<ApiResponse<{ full_name: string }>>("/users/me", {
    full_name: fullName,
  });
  const data = unwrap(response);
  return {
    id: "",
    name: data?.full_name ?? fullName,
    email: "",
    role: "customer",
  };
}

/** Ringkasan bawah profil, sudah dinormalisasi agar tampilannya seragam. */
export async function getProfileInsights(
  role: Role,
  account: InsightAccount | null,
): Promise<ProfileInsights> {
  if (role === "gate_staff") return gateInsights();

  if (
    PREVIEW_MODE ||
    !account?.id ||
    !(await getAccessToken())
  ) {
    return emptyInsights(role);
  }

  switch (role) {
    case "customer":
      return customerInsights();
    case "organizer":
      return organizerInsights(account);
    case "super_admin":
      return adminInsights();
    default:
      return emptyInsights(role);
  }
}
