import type { Order, OrderItem, OrderStatus } from "@/types/order";

/**
 * Data contoh khusus tampilan (UI preview).
 *
 * Dipakai HANYA sebagai fallback ketika backend belum mengirim data, misalnya
 * karena endpoint daftar order organizer/admin belum tersedia. Setiap panel yang
 * memakai data ini wajib menampilkan penanda "Data contoh".
 *
 * Jangan pakai data ini untuk keputusan bisnis atau perhitungan resmi.
 */

export interface SampleSeriesPoint {
  label: string;
  value: number;
}

export interface SampleSlice {
  label: string;
  value: number;
  color: string;
}

export const sampleOrganizerSales: SampleSeriesPoint[] = [
  { label: "20 Nov", value: 4_200_000 },
  { label: "22 Nov", value: 5_850_000 },
  { label: "24 Nov", value: 5_100_000 },
  { label: "26 Nov", value: 7_400_000 },
  { label: "28 Nov", value: 8_950_000 },
  { label: "30 Nov", value: 7_100_000 },
  { label: "2 Des", value: 11_600_000 },
  { label: "4 Des", value: 9_850_000 },
  { label: "6 Des", value: 13_400_000 },
  { label: "8 Des", value: 12_100_000 },
];

export const samplePlatformSales: SampleSeriesPoint[] = [
  { label: "25 Nov", value: 42_500_000 },
  { label: "27 Nov", value: 51_200_000 },
  { label: "29 Nov", value: 48_750_000 },
  { label: "1 Des", value: 63_400_000 },
  { label: "3 Des", value: 71_900_000 },
  { label: "5 Des", value: 66_300_000 },
  { label: "7 Des", value: 84_500_000 },
  { label: "8 Des", value: 79_150_000 },
];

/** Jumlah tiket terjual per periode, pasangan dari deret penjualan organizer. */
export const sampleOrganizerTickets: SampleSeriesPoint[] = [
  { label: "20 Nov", value: 82 },
  { label: "22 Nov", value: 110 },
  { label: "24 Nov", value: 96 },
  { label: "26 Nov", value: 141 },
  { label: "28 Nov", value: 176 },
  { label: "30 Nov", value: 133 },
  { label: "2 Des", value: 212 },
  { label: "4 Des", value: 189 },
  { label: "6 Des", value: 246 },
  { label: "8 Des", value: 221 },
];

/** Jumlah tiket terjual per periode, pasangan dari deret penjualan platform. */
export const samplePlatformTickets: SampleSeriesPoint[] = [
  { label: "25 Nov", value: 820 },
  { label: "27 Nov", value: 960 },
  { label: "29 Nov", value: 910 },
  { label: "1 Des", value: 1_180 },
  { label: "3 Des", value: 1_340 },
  { label: "5 Des", value: 1_240 },
  { label: "7 Des", value: 1_520 },
  { label: "8 Des", value: 1_460 },
];

export const sampleOrganizerOrderStatus: SampleSlice[] = [
  { label: "Lunas", value: 486, color: "#047857" },
  { label: "Menunggu bayar", value: 64, color: "#fbbf24" },
  { label: "Kedaluwarsa", value: 38, color: "#94a3b8" },
  { label: "Dibatalkan", value: 21, color: "#f87171" },
];

export const samplePlatformOrderStatus: SampleSlice[] = [
  { label: "Lunas", value: 3_942, color: "#047857" },
  { label: "Menunggu bayar", value: 512, color: "#fbbf24" },
  { label: "Kedaluwarsa", value: 268, color: "#94a3b8" },
  { label: "Dibatalkan", value: 147, color: "#f87171" },
];

export const sampleCategoryShare: SampleSlice[] = [
  { label: "Musik", value: 42, color: "#2563eb" },
  { label: "Festival", value: 26, color: "#be123c" },
  { label: "Konferensi", value: 14, color: "#6d28d9" },
  { label: "Workshop", value: 10, color: "#0f766e" },
  { label: "Komedi", value: 5, color: "#c2410c" },
  { label: "Olahraga", value: 3, color: "#0f172a" },
];

export const sampleTopOrganizers: SampleSeriesPoint[] = [
  { label: "Neon Live Indonesia", value: 184_500_000 },
  { label: "Ruang Kreatif Studio", value: 121_750_000 },
  { label: "Panggung Nusantara", value: 96_300_000 },
  { label: "Kolektif Senja", value: 74_850_000 },
  { label: "Arena Sports ID", value: 52_400_000 },
];

export const sampleHourlyCheckIns: SampleSeriesPoint[] = [
  { label: "15:00", value: 148 },
  { label: "16:00", value: 326 },
  { label: "17:00", value: 512 },
  { label: "18:00", value: 684 },
  { label: "19:00", value: 741 },
  { label: "20:00", value: 395 },
  { label: "21:00", value: 116 },
];

export const sampleCustomerSpending: SampleSeriesPoint[] = [
  { label: "Jul", value: 850_000 },
  { label: "Agu", value: 1_250_000 },
  { label: "Sep", value: 640_000 },
  { label: "Okt", value: 1_780_000 },
  { label: "Nov", value: 2_150_000 },
  { label: "Des", value: 1_420_000 },
];

export const sampleCustomerCategories: SampleSlice[] = [
  { label: "Musik", value: 5, color: "#2563eb" },
  { label: "Festival", value: 2, color: "#be123c" },
  { label: "Workshop", value: 1, color: "#0f766e" },
];

/* ------------------------- Organizer preview ------------------------- */

export const sampleOrganizerRevenueByEvent: SampleSeriesPoint[] = [
  { label: "Neon Night Festival 2026", value: 38_250_000 },
  { label: "Jazz Under The Stars", value: 24_600_000 },
  { label: "Startup Scale Conference", value: 17_900_000 },
  { label: "Comedy Night Live", value: 9_450_000 },
  { label: "Dangdut Akbar Nusantara", value: 6_200_000 },
];

export const sampleOrganizerCategoryRevenue: SampleSlice[] = [
  { label: "Musik", value: 38_250_000, color: "#2563eb" },
  { label: "Festival", value: 22_400_000, color: "#be123c" },
  { label: "Konferensi", value: 17_900_000, color: "#6d28d9" },
  { label: "Komedi", value: 9_450_000, color: "#c2410c" },
  { label: "Workshop", value: 4_800_000, color: "#0f766e" },
];

/** Ringkasan pencairan contoh (hanya tampil bila belum ada data payout nyata). */
export const sampleOrganizerFinance = {
  paid: 58_500_000,
  pending: 12_750_000,
};

/* --------------------------- Admin preview --------------------------- */

export const sampleEventStatus: SampleSlice[] = [
  { label: "Tayang", value: 24, color: "#047857" },
  { label: "Menunggu moderasi", value: 6, color: "#fbbf24" },
  { label: "Draft", value: 9, color: "#94a3b8" },
  { label: "Ditolak", value: 2, color: "#f87171" },
  { label: "Selesai", value: 14, color: "#0f172a" },
];

export const sampleOrganizerStatus: SampleSlice[] = [
  { label: "Terverifikasi", value: 18, color: "#047857" },
  { label: "Menunggu verifikasi", value: 4, color: "#fbbf24" },
  { label: "Ditolak", value: 2, color: "#f87171" },
  { label: "Ditangguhkan", value: 1, color: "#94a3b8" },
];

export const sampleTopEvents: SampleSeriesPoint[] = [
  { label: "Neon Night Festival 2026", value: 4_812 },
  { label: "Dangdut Akbar Nusantara", value: 3_764 },
  { label: "Jazz Under The Stars", value: 2_908 },
  { label: "Startup Scale Conference", value: 2_115 },
  { label: "Comedy Night Live", value: 1_486 },
];

/** Organizer dengan tiket terjual terbanyak (contoh). */
export const sampleTopOrganizerTickets: SampleSeriesPoint[] = [
  { label: "Neon Live Indonesia", value: 5_120 },
  { label: "Ruang Kreatif Studio", value: 3_860 },
  { label: "Panggung Nusantara", value: 2_940 },
  { label: "Kolektif Senja", value: 1_980 },
  { label: "Arena Sports ID", value: 1_240 },
];

/** Ringkasan keuangan platform contoh (hanya bila belum ada data payout/refund). */
export const sampleAdminFinance = {
  paid: 356_000_000,
  pending: 84_500_000,
  refunded: 26_400_000,
};

export const sampleRefundStatus: SampleSlice[] = [
  { label: "Diajukan", value: 12, color: "#fbbf24" },
  { label: "Disetujui", value: 8, color: "#2563eb" },
  { label: "Diproses", value: 3, color: "#b45309" },
  { label: "Selesai", value: 42, color: "#047857" },
  { label: "Ditolak", value: 5, color: "#f87171" },
];

export const samplePayoutStatus: SampleSlice[] = [
  { label: "Menunggu", value: 9, color: "#fbbf24" },
  { label: "Diproses", value: 5, color: "#2563eb" },
  { label: "Cair", value: 27, color: "#047857" },
  { label: "Ditolak", value: 2, color: "#f87171" },
];

export const sampleUserRole: SampleSlice[] = [
  { label: "Customer", value: 4_820, color: "#0f172a" },
  { label: "Organizer", value: 128, color: "#b45309" },
  { label: "Gate staff", value: 74, color: "#2563eb" },
  { label: "Super admin", value: 6, color: "#047857" },
];

export const sampleUserGrowth: SampleSeriesPoint[] = [
  { label: "Jul", value: 3_420 },
  { label: "Agu", value: 3_685 },
  { label: "Sep", value: 3_940 },
  { label: "Okt", value: 4_215 },
  { label: "Nov", value: 4_520 },
  { label: "Des", value: 5_028 },
];

export const sampleAuditActors: SampleSlice[] = [
  { label: "Super admin", value: 186, color: "#0f172a" },
  { label: "Organizer", value: 94, color: "#b45309" },
  { label: "Sistem", value: 132, color: "#2563eb" },
];

export const sampleAuditVolume: SampleSeriesPoint[] = [
  { label: "2 Des", value: 24 },
  { label: "3 Des", value: 31 },
  { label: "4 Des", value: 19 },
  { label: "5 Des", value: 38 },
  { label: "6 Des", value: 27 },
  { label: "7 Des", value: 45 },
  { label: "8 Des", value: 33 },
];

/* ---------------------------- Gate preview --------------------------- */

export const sampleGateStatus: SampleSlice[] = [
  { label: "Sudah check-in", value: 1_842, color: "#047857" },
  { label: "Belum check-in", value: 310, color: "#fbbf24" },
  { label: "Void", value: 18, color: "#f87171" },
];

type SampleOrderInput = {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  venue: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: OrderStatus;
  items: OrderItem[];
  createdAt: string;
  paymentMethod?: string;
};

function createOrder(input: SampleOrderInput): Order {
  const subtotal = input.items.reduce((total, item) => total + item.subtotal, 0);
  const serviceFee = 15_000;
  return {
    id: input.id,
    eventId: input.eventId,
    eventTitle: input.eventTitle,
    eventDate: input.eventDate,
    venue: input.venue,
    customerId: input.customerId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    status: input.status,
    items: input.items,
    subtotal,
    serviceFee,
    total: subtotal + serviceFee,
    createdAt: input.createdAt,
    expiresAt: input.createdAt,
    paidAt: input.status === "paid" ? input.createdAt : undefined,
    paymentMethod: input.paymentMethod,
  };
}

function item(id: string, name: string, price: number, qty: number): OrderItem {
  return {
    ticketTypeId: id,
    ticketTypeName: name,
    price,
    qty,
    subtotal: price * qty,
  };
}

export const sampleOrganizerOrders: Order[] = [
  createOrder({
    id: "ORD-261208-0182",
    eventId: "evt-neon-fest",
    eventTitle: "Neon Night Festival 2026",
    eventDate: "2026-12-20T19:00:00+07:00",
    venue: "Istora Senayan",
    customerId: "usr-101",
    customerName: "Andi Saputra",
    customerEmail: "andi@email.com",
    customerPhone: "0812 1111 2222",
    status: "paid",
    items: [item("tt-neon-vip", "VIP Festival", 850_000, 2)],
    createdAt: "2026-12-08T09:24:00+07:00",
    paymentMethod: "BCA Virtual Account",
  }),
  createOrder({
    id: "ORD-261208-0176",
    eventId: "evt-neon-fest",
    eventTitle: "Neon Night Festival 2026",
    eventDate: "2026-12-20T19:00:00+07:00",
    venue: "Istora Senayan",
    customerId: "usr-102",
    customerName: "Bella Kartika",
    customerEmail: "bella@email.com",
    customerPhone: "0813 2222 3333",
    status: "paid",
    items: [item("tt-neon-regular", "Regular Festival", 450_000, 3)],
    createdAt: "2026-12-08T08:11:00+07:00",
    paymentMethod: "QRIS",
  }),
  createOrder({
    id: "ORD-261207-0159",
    eventId: "evt-jazz-night",
    eventTitle: "Jazz Under The Stars",
    eventDate: "2026-12-27T20:00:00+07:00",
    venue: "Ciputra Artpreneur",
    customerId: "usr-103",
    customerName: "Citra Dewi",
    customerEmail: "citra@email.com",
    customerPhone: "0857 3333 4444",
    status: "pending",
    items: [item("tt-jazz-premium", "Premium Seating", 650_000, 1)],
    createdAt: "2026-12-07T21:42:00+07:00",
    paymentMethod: "GoPay",
  }),
  createOrder({
    id: "ORD-261207-0148",
    eventId: "evt-jazz-night",
    eventTitle: "Jazz Under The Stars",
    eventDate: "2026-12-27T20:00:00+07:00",
    venue: "Ciputra Artpreneur",
    customerId: "usr-104",
    customerName: "Dimas Prakoso",
    customerEmail: "dimas@email.com",
    customerPhone: "0812 9999 0000",
    status: "paid",
    items: [item("tt-jazz-regular", "Regular", 350_000, 2)],
    createdAt: "2026-12-07T16:05:00+07:00",
    paymentMethod: "Mandiri Virtual Account",
  }),
  createOrder({
    id: "ORD-261206-0121",
    eventId: "evt-startup-conf",
    eventTitle: "Startup Scale Conference",
    eventDate: "2027-01-15T09:00:00+07:00",
    venue: "Jakarta Convention Center",
    customerId: "usr-105",
    customerName: "Eka Prasetya",
    customerEmail: "eka@email.com",
    customerPhone: "0819 4444 5555",
    status: "paid",
    items: [item("tt-conf-business", "Business Pass", 1_250_000, 2)],
    createdAt: "2026-12-06T13:38:00+07:00",
    paymentMethod: "BCA Virtual Account",
  }),
  createOrder({
    id: "ORD-261205-0098",
    eventId: "evt-startup-conf",
    eventTitle: "Startup Scale Conference",
    eventDate: "2027-01-15T09:00:00+07:00",
    venue: "Jakarta Convention Center",
    customerId: "usr-106",
    customerName: "Fajar Nugroho",
    customerEmail: "fajar@email.com",
    customerPhone: "0812 5555 6666",
    status: "expired",
    items: [item("tt-conf-general", "General Pass", 550_000, 1)],
    createdAt: "2026-12-05T10:02:00+07:00",
    paymentMethod: "QRIS",
  }),
  createOrder({
    id: "ORD-261204-0075",
    eventId: "evt-neon-fest",
    eventTitle: "Neon Night Festival 2026",
    eventDate: "2026-12-20T19:00:00+07:00",
    venue: "Istora Senayan",
    customerId: "usr-107",
    customerName: "Gita Lestari",
    customerEmail: "gita@email.com",
    customerPhone: "0878 6666 7777",
    status: "cancelled",
    items: [item("tt-neon-regular", "Regular Festival", 450_000, 1)],
    createdAt: "2026-12-04T18:47:00+07:00",
    paymentMethod: "GoPay",
  }),
  createOrder({
    id: "ORD-261203-0052",
    eventId: "evt-jazz-night",
    eventTitle: "Jazz Under The Stars",
    eventDate: "2026-12-27T20:00:00+07:00",
    venue: "Ciputra Artpreneur",
    customerId: "usr-108",
    customerName: "Hana Maulida",
    customerEmail: "hana@email.com",
    customerPhone: "0813 7777 8888",
    status: "paid",
    items: [item("tt-jazz-premium", "Premium Seating", 650_000, 2)],
    createdAt: "2026-12-03T11:15:00+07:00",
    paymentMethod: "BRI Virtual Account",
  }),
];

export const sampleAdminOrders: Order[] = [
  createOrder({
    id: "ORD-261208-0231",
    eventId: "evt-dangdut-akbar",
    eventTitle: "Dangdut Akbar Nusantara",
    eventDate: "2027-01-03T18:30:00+07:00",
    venue: "Gelora Bung Karno",
    customerId: "usr-201",
    customerName: "Indra Wijaya",
    customerEmail: "indra@email.com",
    customerPhone: "0812 1234 5678",
    status: "paid",
    items: [item("tt-dangdut-festival", "Festival", 275_000, 4)],
    createdAt: "2026-12-08T10:02:00+07:00",
    paymentMethod: "QRIS",
  }),
  createOrder({
    id: "ORD-261208-0228",
    eventId: "evt-neon-fest",
    eventTitle: "Neon Night Festival 2026",
    eventDate: "2026-12-20T19:00:00+07:00",
    venue: "Istora Senayan",
    customerId: "usr-202",
    customerName: "Joko Santoso",
    customerEmail: "joko@email.com",
    customerPhone: "0857 2345 6789",
    status: "paid",
    items: [item("tt-neon-vip", "VIP Festival", 850_000, 2)],
    createdAt: "2026-12-08T09:45:00+07:00",
    paymentMethod: "BCA Virtual Account",
  }),
  createOrder({
    id: "ORD-261208-0224",
    eventId: "evt-startup-conf",
    eventTitle: "Startup Scale Conference",
    eventDate: "2027-01-15T09:00:00+07:00",
    venue: "Jakarta Convention Center",
    customerId: "usr-203",
    customerName: "Kartika Sari",
    customerEmail: "kartika@email.com",
    customerPhone: "0819 3456 7890",
    status: "pending",
    items: [item("tt-conf-business", "Business Pass", 1_250_000, 1)],
    createdAt: "2026-12-08T08:30:00+07:00",
    paymentMethod: "GoPay",
  }),
  createOrder({
    id: "ORD-261207-0219",
    eventId: "evt-comedy-night",
    eventTitle: "Comedy Night Live",
    eventDate: "2026-12-22T20:00:00+07:00",
    venue: "Balai Sarbini",
    customerId: "usr-204",
    customerName: "Lukman Hakim",
    customerEmail: "lukman@email.com",
    customerPhone: "0813 4567 8901",
    status: "paid",
    items: [item("tt-comedy-regular", "Regular", 250_000, 2)],
    createdAt: "2026-12-07T19:20:00+07:00",
    paymentMethod: "QRIS",
  }),
  createOrder({
    id: "ORD-261207-0214",
    eventId: "evt-jazz-night",
    eventTitle: "Jazz Under The Stars",
    eventDate: "2026-12-27T20:00:00+07:00",
    venue: "Ciputra Artpreneur",
    customerId: "usr-205",
    customerName: "Maya Anggraini",
    customerEmail: "maya@email.com",
    customerPhone: "0812 5678 9012",
    status: "expired",
    items: [item("tt-jazz-regular", "Regular", 350_000, 3)],
    createdAt: "2026-12-07T14:05:00+07:00",
    paymentMethod: "Mandiri Virtual Account",
  }),
  createOrder({
    id: "ORD-261206-0201",
    eventId: "evt-dangdut-akbar",
    eventTitle: "Dangdut Akbar Nusantara",
    eventDate: "2027-01-03T18:30:00+07:00",
    venue: "Gelora Bung Karno",
    customerId: "usr-206",
    customerName: "Nanda Pratama",
    customerEmail: "nanda@email.com",
    customerPhone: "0878 6789 0123",
    status: "paid",
    items: [item("tt-dangdut-festival", "Festival", 275_000, 6)],
    createdAt: "2026-12-06T16:42:00+07:00",
    paymentMethod: "BRI Virtual Account",
  }),
  createOrder({
    id: "ORD-261205-0188",
    eventId: "evt-startup-conf",
    eventTitle: "Startup Scale Conference",
    eventDate: "2027-01-15T09:00:00+07:00",
    venue: "Jakarta Convention Center",
    customerId: "usr-207",
    customerName: "Oka Mahendra",
    customerEmail: "oka@email.com",
    customerPhone: "0819 7890 1234",
    status: "cancelled",
    items: [item("tt-conf-general", "General Pass", 550_000, 2)],
    createdAt: "2026-12-05T12:33:00+07:00",
    paymentMethod: "GoPay",
  }),
];
