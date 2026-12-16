import type { EventCategory, TicketType } from "@/types/event";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type SectionKind = "seated" | "standing";
export type SeatStyle = "chair" | "sofa";
export type StageStyle = "arena" | "festival" | "acoustic" | "rock" | "dj" | "intimate";
export type VenueScale = "intimate" | "medium" | "medium-large" | "large" | "massive";
export type SeatingMode = "numbered" | "grouped";

export interface VenueTierSpec {
  tierIndex: number;
  code: string;
  defaultName: string;
  kind: SectionKind;
  gateLabel: string;
  defaultPrice: number;
  defaultQuota: number;
  color: string;
  description: string;
}

export interface VenueSectionSpec {
  code: string;
  label: string;
  kind: SectionKind;
  seatStyle?: SeatStyle;
  /** Ticket-name keywords used to map an EO ticket category onto this zone. */
  match: string[];
  /** Fixed tier index matching VenueTierSpec.tierIndex (0 = highest tier). */
  tierIndex: number;
  angleDeg: number;
  arcDeg: number;
  innerRadius: number;
  depth: number;
  baseY: number;
  riseY: number;
  rows?: number;
  seatsPerRow?: number;
  gateLabel: string;
  color: string;
}

export interface VenueCategoryLayout {
  venueTitle: string;
  scale: VenueScale;
  scaleLabel: string;
  seatingMode: SeatingMode;
  seatingModeLabel: string;
  capacityHint: string;
  formatLabel: string;
  defaultAccessInfo: string;
  stageStyle: StageStyle;
  outdoor?: boolean;
  accentColor: string;
  stageWidth: number;
  stageDepth: number;
  stageHeight: number;
  stageZ: number;
  centerZ: number;
  floorCenterZ: number;
  arenaRadius: number;
  tiers: VenueTierSpec[];
  sections: VenueSectionSpec[];
}

export interface Viewpoint {
  sectionCode: string;
  kind: "seat" | "spot";
  row: number;
  col: number;
  code: string;
  label: string;
  soldOut?: boolean;
  povPos: [number, number, number];
  povLookAt: [number, number, number];
}

export interface MappedVenueSection {
  spec: VenueSectionSpec;
  ticket: TicketType;
  modeLabel: string;
  remaining: number;
  soldRatio: number;
  soldOut: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Constants                                                                 */
/* -------------------------------------------------------------------------- */

export const STANDING_ROWS = ["Depan", "Tengah", "Belakang"] as const;
export const STANDING_COLS = ["Kiri", "Tengah", "Kanan"] as const;

const SEAT_EYE_HEIGHT = 1.15;
const STANDING_EYE_HEIGHT = 1.65;
const SEAT_ARC_MARGIN_DEG = 2.5;
const SPOT_ROW_FRACTIONS = [0.2, 0.5, 0.8];
const SPOT_COL_FRACTIONS = [0.22, 0.5, 0.78];

const GOLD = "#f5b82e";
const VIOLET = "#a78bfa";
const SKY = "#38bdf8";
const ORANGE = "#fb923c";
const EMERALD = "#34d399";

/* -------------------------------------------------------------------------- */
/*  6 Venue Scale Templates: intimate → medium → medium-large → stadium → massive */
/* -------------------------------------------------------------------------- */

export const VENUE_LAYOUTS: Record<EventCategory, VenueCategoryLayout> = {
  showcase: {
    venueTitle: "Intimate Showcase Theater",
    scale: "intimate",
    scaleLabel: "Kecil · Intimate Theater",
    seatingMode: "numbered",
    seatingModeLabel: "Numbered Seating (Kursi Bernomor)",
    capacityHint: "± 250 – 500 kursi",
    formatLabel: "Full Numbered Seating · VIP Depan & CAT 1",
    defaultAccessInfo:
      "Gate A: VIP Seated (baris depan) · Gate B: CAT 1 Seated · Fasilitas: lobby AC, musholla, toilet, dan merchandise booth.",
    stageStyle: "intimate",
    accentColor: GOLD,
    stageWidth: 8,
    stageDepth: 3.4,
    stageHeight: 0.7,
    stageZ: -5,
    centerZ: -10,
    floorCenterZ: 0.5,
    arenaRadius: 13.5,
    tiers: [
      {
        tierIndex: 0,
        code: "VIP",
        defaultName: "VIP Seated",
        kind: "seated",
        gateLabel: "Gate A · VIP Front",
        defaultPrice: 450000,
        defaultQuota: 120,
        color: GOLD,
        description: "Kursi bernomor baris depan (A–D) sangat dekat dengan panggung.",
      },
      {
        tierIndex: 1,
        code: "CAT1",
        defaultName: "CAT 1 Seated",
        kind: "seated",
        gateLabel: "Gate B · Main Hall",
        defaultPrice: 225000,
        defaultQuota: 220,
        color: SKY,
        description: "Kursi bernomor bertingkat (A–E) dengan pandangan jelas ke seluruh panggung.",
      },
    ],
    sections: [
      { code: "VIP-L", label: "VIP Seated Kiri", kind: "seated", match: ["vip"], tierIndex: 0, angleDeg: -26, arcDeg: 22, innerRadius: 8.2, depth: 3.2, baseY: 0.1, riseY: 0.65, rows: 4, seatsPerRow: 5, gateLabel: "Gate A · VIP Front", color: GOLD },
      { code: "VIP-C", label: "VIP Seated Tengah", kind: "seated", match: ["vip"], tierIndex: 0, angleDeg: 0, arcDeg: 26, innerRadius: 8.2, depth: 3.2, baseY: 0.1, riseY: 0.65, rows: 4, seatsPerRow: 7, gateLabel: "Gate A · VIP Front", color: GOLD },
      { code: "VIP-R", label: "VIP Seated Kanan", kind: "seated", match: ["vip"], tierIndex: 0, angleDeg: 26, arcDeg: 22, innerRadius: 8.2, depth: 3.2, baseY: 0.1, riseY: 0.65, rows: 4, seatsPerRow: 5, gateLabel: "Gate A · VIP Front", color: GOLD },
      { code: "CAT1-L", label: "CAT 1 Seated Kiri", kind: "seated", match: ["cat 1", "cat1", "regular", "seated"], tierIndex: 1, angleDeg: -28, arcDeg: 24, innerRadius: 12.2, depth: 4.5, baseY: 0.9, riseY: 1.4, rows: 5, seatsPerRow: 7, gateLabel: "Gate B · Main Hall", color: SKY },
      { code: "CAT1-C", label: "CAT 1 Seated Tengah", kind: "seated", match: ["cat 1", "cat1", "regular", "seated"], tierIndex: 1, angleDeg: 0, arcDeg: 28, innerRadius: 12.2, depth: 4.5, baseY: 0.9, riseY: 1.4, rows: 5, seatsPerRow: 9, gateLabel: "Gate B · Main Hall", color: SKY },
      { code: "CAT1-R", label: "CAT 1 Seated Kanan", kind: "seated", match: ["cat 1", "cat1", "regular", "seated"], tierIndex: 1, angleDeg: 28, arcDeg: 24, innerRadius: 12.2, depth: 4.5, baseY: 0.9, riseY: 1.4, rows: 5, seatsPerRow: 7, gateLabel: "Gate B · Main Hall", color: SKY },
    ],
  },

  "jazz-akustik": {
    venueTitle: "Symphony Concert Hall",
    scale: "medium",
    scaleLabel: "Sedang · Concert Hall",
    seatingMode: "numbered",
    seatingModeLabel: "Numbered Seating (Kursi Bernomor)",
    capacityHint: "± 800 – 1.500 kursi",
    formatLabel: "Full Numbered Seating · VIP Orchestra & CAT 1 Balkon",
    defaultAccessInfo:
      "Gate A: VIP Orchestra Lantai 1 · Gate B: CAT 1 Balkon Lantai 2 · Fasilitas: akustik hall, lounge VIP, lift akses disabilitas, parkir basement.",
    stageStyle: "acoustic",
    accentColor: "#fcd34d",
    stageWidth: 12,
    stageDepth: 5,
    stageHeight: 1.0,
    stageZ: -7.5,
    centerZ: -14.5,
    floorCenterZ: -1.0,
    arenaRadius: 16.5,
    tiers: [
      {
        tierIndex: 0,
        code: "VIP",
        defaultName: "VIP Orchestra Seated",
        kind: "seated",
        gateLabel: "Gate A · Orchestra Lt. 1",
        defaultPrice: 550000,
        defaultQuota: 500,
        color: GOLD,
        description: "Kursi bernomor lantai 1 Orchestra dengan kualitas akustik terbaik.",
      },
      {
        tierIndex: 1,
        code: "CAT1",
        defaultName: "CAT 1 Balcony Seated",
        kind: "seated",
        gateLabel: "Gate B · Balkon Lt. 2",
        defaultPrice: 285000,
        defaultQuota: 600,
        color: VIOLET,
        description: "Kursi bernomor Balkon Lantai 2 dengan pandangan menyeluruh ke panggung.",
      },
    ],
    sections: [
      { code: "ORCH-L", label: "VIP Orchestra Kiri", kind: "seated", match: ["orchestra", "vip"], tierIndex: 0, angleDeg: -27, arcDeg: 23, innerRadius: 11.0, depth: 6.2, baseY: 0.1, riseY: 1.4, rows: 7, seatsPerRow: 7, gateLabel: "Gate A · Orchestra Kiri", color: GOLD },
      { code: "ORCH-C", label: "VIP Orchestra Tengah", kind: "seated", match: ["orchestra", "vip"], tierIndex: 0, angleDeg: 0, arcDeg: 28, innerRadius: 11.0, depth: 6.2, baseY: 0.1, riseY: 1.4, rows: 7, seatsPerRow: 9, gateLabel: "Gate A · Orchestra Utama", color: GOLD },
      { code: "ORCH-R", label: "VIP Orchestra Kanan", kind: "seated", match: ["orchestra", "vip"], tierIndex: 0, angleDeg: 27, arcDeg: 23, innerRadius: 11.0, depth: 6.2, baseY: 0.1, riseY: 1.4, rows: 7, seatsPerRow: 7, gateLabel: "Gate A · Orchestra Kanan", color: GOLD },
      { code: "BALC-L", label: "CAT 1 Balkon Kiri Lt. 2", kind: "seated", match: ["balcony", "balkon", "cat 1", "cat 2", "regular"], tierIndex: 1, angleDeg: -28, arcDeg: 24, innerRadius: 18.2, depth: 4.4, baseY: 3.4, riseY: 1.8, rows: 5, seatsPerRow: 10, gateLabel: "Gate B · Balkon Kiri", color: VIOLET },
      { code: "BALC-C", label: "CAT 1 Balkon Tengah Lt. 2", kind: "seated", match: ["balcony", "balkon", "cat 1", "cat 2", "regular"], tierIndex: 1, angleDeg: 0, arcDeg: 28, innerRadius: 18.2, depth: 4.4, baseY: 3.4, riseY: 1.8, rows: 5, seatsPerRow: 12, gateLabel: "Gate B · Balkon Tengah", color: VIOLET },
      { code: "BALC-R", label: "CAT 1 Balkon Kanan Lt. 2", kind: "seated", match: ["balcony", "balkon", "cat 1", "cat 2", "regular"], tierIndex: 1, angleDeg: 28, arcDeg: 24, innerRadius: 18.2, depth: 4.4, baseY: 3.4, riseY: 1.8, rows: 5, seatsPerRow: 10, gateLabel: "Gate B · Balkon Kanan", color: VIOLET },
    ],
  },

  "indie-rock": {
    venueTitle: "Live Rock Hall",
    scale: "medium",
    scaleLabel: "Menengah · Live Hall",
    seatingMode: "grouped",
    seatingModeLabel: "Zona Terkelompok (VVIP / VIP / Festival / CAT 1)",
    capacityHint: "± 2.000 – 4.000 penonton",
    formatLabel: "VVIP Pit + Festival Standing + Tribun VIP & CAT 1",
    defaultAccessInfo:
      "Gate A: VVIP Front Pit (Fast Track) · Gate B: Festival Standing Pit · Gate C: Tribun VIP & CAT 1 · Fasilitas: food court, area merokok, medical post.",
    stageStyle: "rock",
    accentColor: "#f97316",
    stageWidth: 14,
    stageDepth: 5,
    stageHeight: 1.5,
    stageZ: -8.5,
    centerZ: -15,
    floorCenterZ: 0.5,
    arenaRadius: 19,
    tiers: [
      {
        tierIndex: 0,
        code: "VVIP",
        defaultName: "VVIP Front Pit",
        kind: "standing",
        gateLabel: "Gate A · VVIP Fast Track",
        defaultPrice: 750000,
        defaultQuota: 350,
        color: GOLD,
        description: "Zona berdiri paling depan tepat di barikade panggung + jalur fast track.",
      },
      {
        tierIndex: 1,
        code: "VIP",
        defaultName: "VIP Tribun Samping",
        kind: "seated",
        gateLabel: "Gate C · VIP Tribun",
        defaultPrice: 550000,
        defaultQuota: 650,
        color: VIOLET,
        description: "Tribun duduk elevasi di sisi kiri dan kanan panggung.",
      },
      {
        tierIndex: 2,
        code: "FEST",
        defaultName: "Festival Standing Pit",
        kind: "standing",
        gateLabel: "Gate B · Festival Utama",
        defaultPrice: 350000,
        defaultQuota: 1400,
        color: ORANGE,
        description: "Area standing utama di tengah hall menghadap langsung panggung.",
      },
      {
        tierIndex: 3,
        code: "CAT1",
        defaultName: "CAT 1 Tribun Belakang",
        kind: "seated",
        gateLabel: "Gate C · Tribun Belakang",
        defaultPrice: 275000,
        defaultQuota: 800,
        color: SKY,
        description: "Tribun duduk bertingkat di sisi belakang menghadap lurus ke panggung.",
      },
    ],
    sections: [
      { code: "VVIP", label: "VVIP Front Pit", kind: "standing", match: ["vvip", "front", "soundcheck"], tierIndex: 0, angleDeg: 0, arcDeg: 46, innerRadius: 10.2, depth: 3.4, baseY: 0.05, riseY: 0, gateLabel: "Gate A · VVIP Fast Track", color: GOLD },
      { code: "FEST", label: "Festival Standing Pit", kind: "standing", match: ["pit", "festival", "standing"], tierIndex: 2, angleDeg: 0, arcDeg: 58, innerRadius: 14.2, depth: 6.0, baseY: 0.05, riseY: 0, gateLabel: "Gate B · Festival Utama", color: ORANGE },
      { code: "VIP-L", label: "VIP Tribun Kiri", kind: "seated", match: ["vip"], tierIndex: 1, angleDeg: -44, arcDeg: 24, innerRadius: 15.2, depth: 4.5, baseY: 1.6, riseY: 2.6, rows: 6, seatsPerRow: 9, gateLabel: "Gate C · VIP Tribun Kiri", color: VIOLET },
      { code: "VIP-R", label: "VIP Tribun Kanan", kind: "seated", match: ["vip"], tierIndex: 1, angleDeg: 44, arcDeg: 24, innerRadius: 15.2, depth: 4.5, baseY: 1.6, riseY: 2.6, rows: 6, seatsPerRow: 9, gateLabel: "Gate C · VIP Tribun Kanan", color: VIOLET },
      { code: "CAT1-C", label: "CAT 1 Tribun Belakang", kind: "seated", match: ["cat 1", "tribun", "mezzanine", "seated"], tierIndex: 3, angleDeg: 0, arcDeg: 44, innerRadius: 21.4, depth: 4.8, baseY: 1.9, riseY: 2.8, rows: 6, seatsPerRow: 20, gateLabel: "Gate C · Tribun Belakang", color: SKY },
    ],
  },

  "edm-dj": {
    venueTitle: "360° Electronic Club Arena",
    scale: "medium-large",
    scaleLabel: "Menengah–Besar · Club Arena",
    seatingMode: "grouped",
    seatingModeLabel: "Zona Terkelompok (VVIP / VIP Sofa / Dancefloor)",
    capacityHint: "± 2.000 – 5.000 penonton",
    formatLabel: "VVIP Stage Side + VIP Sofa Deck + Main Dancefloor",
    defaultAccessInfo:
      "Gate VVIP: akses samping DJ Booth · Gate VIP: VIP Sofa Lounge Deck · Gate GA: Main Dancefloor · Fasilitas: bar, lounge, loker penyimpanan, valet.",
    stageStyle: "dj",
    accentColor: SKY,
    stageWidth: 12,
    stageDepth: 5,
    stageHeight: 2.2,
    stageZ: -9,
    centerZ: -15,
    floorCenterZ: -1.0,
    arenaRadius: 19.5,
    tiers: [
      {
        tierIndex: 0,
        code: "VVIP",
        defaultName: "VVIP Stage Side",
        kind: "standing",
        gateLabel: "Gate VVIP · Booth Side",
        defaultPrice: 1250000,
        defaultQuota: 300,
        color: GOLD,
        description: "Deck eksklusif tepat di sisi kiri & kanan DJ Booth.",
      },
      {
        tierIndex: 1,
        code: "VIP",
        defaultName: "VIP Sofa Deck",
        kind: "seated",
        gateLabel: "Gate VIP · Sofa Lounge",
        defaultPrice: 850000,
        defaultQuota: 600,
        color: VIOLET,
        description: "Sofa lounge elevasi dengan pandangan penuh ke DJ Booth & laser show.",
      },
      {
        tierIndex: 2,
        code: "GA",
        defaultName: "Festival Dancefloor GA",
        kind: "standing",
        gateLabel: "Gate GA · Main Dancefloor",
        defaultPrice: 375000,
        defaultQuota: 2500,
        color: SKY,
        description: "Main dancefloor luas tepat di depan DJ Booth.",
      },
    ],
    sections: [
      { code: "VVIP-L", label: "VVIP Stage Side Kiri", kind: "standing", match: ["stage side", "vvip"], tierIndex: 0, angleDeg: -46, arcDeg: 14, innerRadius: 10.6, depth: 3.6, baseY: 0.7, riseY: 0, gateLabel: "Gate VVIP · Booth Side", color: GOLD },
      { code: "VVIP-R", label: "VVIP Stage Side Kanan", kind: "standing", match: ["stage side", "vvip"], tierIndex: 0, angleDeg: 46, arcDeg: 14, innerRadius: 10.6, depth: 3.6, baseY: 0.7, riseY: 0, gateLabel: "Gate VVIP · Booth Side", color: GOLD },
      { code: "FLOOR", label: "Main Dancefloor GA", kind: "standing", match: ["dancefloor", "ga", "standing", "festival"], tierIndex: 2, angleDeg: 0, arcDeg: 62, innerRadius: 10.2, depth: 9.6, baseY: 0.05, riseY: 0, gateLabel: "Gate GA · Main Dancefloor", color: SKY },
      { code: "SOFA-L", label: "VIP Sofa Deck Kiri", kind: "seated", seatStyle: "sofa", match: ["sofa", "deck", "lounge", "vip"], tierIndex: 1, angleDeg: -36, arcDeg: 20, innerRadius: 21.0, depth: 3.4, baseY: 1.9, riseY: 0.7, rows: 2, seatsPerRow: 5, gateLabel: "Gate VIP · Sofa Lounge", color: VIOLET },
      { code: "SOFA-C", label: "VIP Sofa Deck Tengah", kind: "seated", seatStyle: "sofa", match: ["sofa", "deck", "lounge", "vip"], tierIndex: 1, angleDeg: 0, arcDeg: 26, innerRadius: 21.0, depth: 3.4, baseY: 1.9, riseY: 0.7, rows: 2, seatsPerRow: 7, gateLabel: "Gate VIP · Sofa Lounge", color: VIOLET },
      { code: "SOFA-R", label: "VIP Sofa Deck Kanan", kind: "seated", seatStyle: "sofa", match: ["sofa", "deck", "lounge", "vip"], tierIndex: 1, angleDeg: 36, arcDeg: 20, innerRadius: 21.0, depth: 3.4, baseY: 1.9, riseY: 0.7, rows: 2, seatsPerRow: 5, gateLabel: "Gate VIP · Sofa Lounge", color: VIOLET },
    ],
  },

  konser: {
    venueTitle: "Full-Bowl Concert Stadium",
    scale: "large",
    scaleLabel: "Besar · Stadion Full Seated + VVIP",
    seatingMode: "grouped",
    seatingModeLabel: "Zona Terkelompok (VVIP / VIP / CAT 1 / CAT 2)",
    capacityHint: "± 8.000 – 18.000 penonton",
    formatLabel: "VVIP Pit + VIP Floor + Full Lower Bowl (CAT 1) & Upper Bowl (CAT 2)",
    defaultAccessInfo:
      "Gate A: VVIP Pit Fast Track · Gate B: VIP Floor Seated · Gate C: CAT 1 Lower Bowl · Gate D: CAT 2 Upper Bowl · Fasilitas: shuttle bus, parkir luas, food plaza, medical & musholla di tiap sektor.",
    stageStyle: "arena",
    accentColor: GOLD,
    stageWidth: 20,
    stageDepth: 6.5,
    stageHeight: 2.0,
    stageZ: -12,
    centerZ: -18,
    floorCenterZ: 4,
    arenaRadius: 32,
    tiers: [
      {
        tierIndex: 0,
        code: "VVIP",
        defaultName: "VVIP Pit (Catwalk)",
        kind: "standing",
        gateLabel: "Gate A · VVIP Fast Track",
        defaultPrice: 2850000,
        defaultQuota: 800,
        color: GOLD,
        description: "Area terdekat di sekeliling main stage & catwalk runway + jalur fast track.",
      },
      {
        tierIndex: 1,
        code: "VIP",
        defaultName: "VIP Floor Seated",
        kind: "seated",
        gateLabel: "Gate B · VIP Floor",
        defaultPrice: 1950000,
        defaultQuota: 1400,
        color: ORANGE,
        description: "Blok kursi lantai arena tepat di belakang VVIP menghadap lurus panggung.",
      },
      {
        tierIndex: 2,
        code: "CAT1",
        defaultName: "CAT 1 Lower Bowl",
        kind: "seated",
        gateLabel: "Gate C · Lower Bowl",
        defaultPrice: 1250000,
        defaultQuota: 4500,
        color: SKY,
        description: "Tribun bawah bertingkat mengelilingi penuh sisi kiri, tengah, dan kanan stadion.",
      },
      {
        tierIndex: 3,
        code: "CAT2",
        defaultName: "CAT 2 Upper Bowl",
        kind: "seated",
        gateLabel: "Gate D · Upper Bowl",
        defaultPrice: 750000,
        defaultQuota: 5500,
        color: VIOLET,
        description: "Tribun atas melingkar penuh dengan pandangan panoramik stadion.",
      },
    ],
    sections: [
      // Floor: VVIP Pit around runway + VIP Floor Seated
      { code: "VVIP", label: "VVIP Pit (Catwalk)", kind: "standing", match: ["vvip", "pit", "soundcheck"], tierIndex: 0, angleDeg: 0, arcDeg: 42, innerRadius: 12.6, depth: 5.8, baseY: 0.05, riseY: 0, gateLabel: "Gate A · VVIP Fast Track", color: GOLD },
      { code: "VIP-FL", label: "VIP Floor Seated", kind: "seated", match: ["vip", "festival", "floor"], tierIndex: 1, angleDeg: 0, arcDeg: 46, innerRadius: 19.2, depth: 6.2, baseY: 0.1, riseY: 0.6, rows: 7, seatsPerRow: 20, gateLabel: "Gate B · VIP Floor", color: ORANGE },
      // Full Lower Bowl (5 full wrap-around blocks: -74° to +74°)
      { code: "CAT1-FL", label: "CAT 1 Lower Kiri Depan", kind: "seated", match: ["cat 1", "cat1", "lower", "tribun bawah"], tierIndex: 2, angleDeg: -68, arcDeg: 24, innerRadius: 17.5, depth: 5.8, baseY: 1.5, riseY: 3.4, rows: 7, seatsPerRow: 10, gateLabel: "Gate C1 · Lower Kiri", color: SKY },
      { code: "CAT1-L", label: "CAT 1 Lower Kiri", kind: "seated", match: ["cat 1", "cat1", "lower", "tribun bawah"], tierIndex: 2, angleDeg: -38, arcDeg: 28, innerRadius: 23.0, depth: 5.8, baseY: 1.5, riseY: 3.4, rows: 7, seatsPerRow: 14, gateLabel: "Gate C2 · Lower Kiri", color: SKY },
      { code: "CAT1-C", label: "CAT 1 Lower Tengah", kind: "seated", match: ["cat 1", "cat1", "lower", "tribun bawah"], tierIndex: 2, angleDeg: 0, arcDeg: 38, innerRadius: 27.0, depth: 5.8, baseY: 1.5, riseY: 3.4, rows: 7, seatsPerRow: 24, gateLabel: "Gate C3 · Lower Tengah", color: SKY },
      { code: "CAT1-R", label: "CAT 1 Lower Kanan", kind: "seated", match: ["cat 1", "cat1", "lower", "tribun bawah"], tierIndex: 2, angleDeg: 38, arcDeg: 28, innerRadius: 23.0, depth: 5.8, baseY: 1.5, riseY: 3.4, rows: 7, seatsPerRow: 14, gateLabel: "Gate C4 · Lower Kanan", color: SKY },
      { code: "CAT1-FR", label: "CAT 1 Lower Kanan Depan", kind: "seated", match: ["cat 1", "cat1", "lower", "tribun bawah"], tierIndex: 2, angleDeg: 68, arcDeg: 24, innerRadius: 17.5, depth: 5.8, baseY: 1.5, riseY: 3.4, rows: 7, seatsPerRow: 10, gateLabel: "Gate C5 · Lower Kanan", color: SKY },
      // Full Upper Bowl (5 full elevated wrap-around blocks: -68° to +68°)
      { code: "CAT2-FL", label: "CAT 2 Upper Kiri Depan", kind: "seated", match: ["cat 2", "cat2", "cat 3", "upper", "tribun atas", "tribun"], tierIndex: 3, angleDeg: -66, arcDeg: 24, innerRadius: 24.4, depth: 5.6, baseY: 5.8, riseY: 3.6, rows: 6, seatsPerRow: 12, gateLabel: "Gate D1 · Upper 201", color: VIOLET },
      { code: "CAT2-L", label: "CAT 2 Upper Kiri", kind: "seated", match: ["cat 2", "cat2", "cat 3", "upper", "tribun atas", "tribun"], tierIndex: 3, angleDeg: -37, arcDeg: 28, innerRadius: 30.0, depth: 5.6, baseY: 5.8, riseY: 3.6, rows: 6, seatsPerRow: 17, gateLabel: "Gate D2 · Upper 202", color: VIOLET },
      { code: "CAT2-C", label: "CAT 2 Upper Tengah", kind: "seated", match: ["cat 2", "cat2", "cat 3", "upper", "tribun atas", "tribun"], tierIndex: 3, angleDeg: 0, arcDeg: 36, innerRadius: 34.0, depth: 5.6, baseY: 5.8, riseY: 3.6, rows: 6, seatsPerRow: 26, gateLabel: "Gate D3 · Upper 203", color: VIOLET },
      { code: "CAT2-R", label: "CAT 2 Upper Kanan", kind: "seated", match: ["cat 2", "cat2", "cat 3", "upper", "tribun atas", "tribun"], tierIndex: 3, angleDeg: 37, arcDeg: 28, innerRadius: 30.0, depth: 5.6, baseY: 5.8, riseY: 3.6, rows: 6, seatsPerRow: 17, gateLabel: "Gate D4 · Upper 204", color: VIOLET },
      { code: "CAT2-FR", label: "CAT 2 Upper Kanan Depan", kind: "seated", match: ["cat 2", "cat2", "cat 3", "upper", "tribun atas", "tribun"], tierIndex: 3, angleDeg: 66, arcDeg: 24, innerRadius: 24.4, depth: 5.6, baseY: 5.8, riseY: 3.6, rows: 6, seatsPerRow: 12, gateLabel: "Gate D5 · Upper 205", color: VIOLET },
    ],
  },

  festival: {
    venueTitle: "Outdoor Festival Grounds",
    scale: "massive",
    scaleLabel: "Sangat Luas · Lapangan Festival",
    seatingMode: "grouped",
    seatingModeLabel: "Zona Gate Terkelompok (VVIP / VIP Deck / GA Gate A–C)",
    capacityHint: "± 15.000 – 40.000 penonton",
    formatLabel: "All-Standing Outdoor · VVIP Front Pit, VIP Deck & Festival Gate A/B/C",
    defaultAccessInfo:
      "Gate VVIP: Fast Track Front Pit · Gate VIP: VIP Elevated Deck (Kiri/Kanan) · Gate A/B/C: Festival General Admission · Fasilitas: Main Stage + Second Stage, FOH Tower, tenda medis, water refill station, musholla & F&B village.",
    stageStyle: "festival",
    outdoor: true,
    accentColor: ORANGE,
    stageWidth: 24,
    stageDepth: 7.5,
    stageHeight: 2.6,
    stageZ: -15,
    centerZ: -25,
    floorCenterZ: 2,
    arenaRadius: 48,
    tiers: [
      {
        tierIndex: 0,
        code: "VVIP",
        defaultName: "VVIP Front Pit",
        kind: "standing",
        gateLabel: "Gate VVIP · Fast Track",
        defaultPrice: 1850000,
        defaultQuota: 2000,
        color: GOLD,
        description: "Area terdepan langsung di depan Main Stage dengan akses Fast Track & lounge.",
      },
      {
        tierIndex: 1,
        code: "VIP",
        defaultName: "VIP Elevated Deck",
        kind: "standing",
        gateLabel: "Gate VIP · Elevated Deck",
        defaultPrice: 1150000,
        defaultQuota: 3500,
        color: ORANGE,
        description: "Platform elevasi sisi kiri & kanan dengan pandangan bebas hambatan ke Main Stage.",
      },
      {
        tierIndex: 2,
        code: "GA",
        defaultName: "Festival GA (Gate A/B/C)",
        kind: "standing",
        gateLabel: "Gate A / B / C · Festival",
        defaultPrice: 485000,
        defaultQuota: 18000,
        color: SKY,
        description: "Akses penuh lapangan festival (Main Stage & Second Stage) melalui Gate A, B, atau C.",
      },
    ],
    sections: [
      { code: "VVIP", label: "VVIP Front Pit", kind: "standing", match: ["vvip", "front pit", "pit"], tierIndex: 0, angleDeg: 0, arcDeg: 44, innerRadius: 15.6, depth: 7.0, baseY: 0.05, riseY: 0, gateLabel: "Gate VVIP · Fast Track", color: GOLD },
      { code: "DECK-L", label: "VIP Elevated Deck Kiri", kind: "standing", match: ["deck", "lounge", "vip"], tierIndex: 1, angleDeg: -42, arcDeg: 18, innerRadius: 24.5, depth: 6.5, baseY: 1.8, riseY: 0, gateLabel: "Gate VIP · Deck Kiri", color: ORANGE },
      { code: "DECK-R", label: "VIP Elevated Deck Kanan", kind: "standing", match: ["deck", "lounge", "vip"], tierIndex: 1, angleDeg: 42, arcDeg: 18, innerRadius: 24.5, depth: 6.5, baseY: 1.8, riseY: 0, gateLabel: "Gate VIP · Deck Kanan", color: ORANGE },
      { code: "GA-A", label: "Festival GA · Gate A (Barat)", kind: "standing", match: ["ga", "festival", "standing"], tierIndex: 2, angleDeg: -22, arcDeg: 20, innerRadius: 24.0, depth: 18.0, baseY: 0.05, riseY: 0, gateLabel: "Gate A (Barat)", color: SKY },
      { code: "GA-B", label: "Festival GA · Gate B (Tengah)", kind: "standing", match: ["ga", "festival", "standing"], tierIndex: 2, angleDeg: 0, arcDeg: 22, innerRadius: 24.0, depth: 18.0, baseY: 0.05, riseY: 0, gateLabel: "Gate B (Tengah)", color: EMERALD },
      { code: "GA-C", label: "Festival GA · Gate C (Timur)", kind: "standing", match: ["ga", "festival", "standing"], tierIndex: 2, angleDeg: 22, arcDeg: 20, innerRadius: 24.0, depth: 18.0, baseY: 0.05, riseY: 0, gateLabel: "Gate C (Timur · Second Stage)", color: SKY },
    ],
  },
};

export function defaultCapacityForLayout(template: EventCategory): number {
  const layout = VENUE_LAYOUTS[template] ?? VENUE_LAYOUTS.konser;
  return layout.tiers.reduce((sum, t) => sum + t.defaultQuota, 0);
}

/* -------------------------------------------------------------------------- */
/*  Geometry & Sold-out helpers (shared by 3D canvas + modal)                 */
/* -------------------------------------------------------------------------- */

export function polarToWorld(centerZ: number, radius: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [Math.sin(rad) * radius, centerZ + Math.cos(rad) * radius];
}

export function stageLookTarget(layout: VenueCategoryLayout): [number, number, number] {
  return [0, layout.stageHeight + 1.5, layout.stageZ];
}

export function rowFloorY(spec: VenueSectionSpec, row: number): number {
  const rows = spec.rows ?? 1;
  return spec.baseY + (rows > 1 ? row / (rows - 1) : 0) * spec.riseY;
}

export function rowRadius(spec: VenueSectionSpec, row: number): number {
  const rows = spec.rows ?? 1;
  return spec.innerRadius + (spec.depth / rows) * (row + 0.5);
}

export function seatAngleDeg(spec: VenueSectionSpec, col: number): number {
  const perRow = spec.seatsPerRow ?? 1;
  const usable = spec.arcDeg - SEAT_ARC_MARGIN_DEG;
  const frac = perRow === 1 ? 0.5 : col / (perRow - 1);
  return spec.angleDeg - usable / 2 + usable * frac;
}

export function seatSpacing(spec: VenueSectionSpec, row: number): number {
  const perRow = spec.seatsPerRow ?? 1;
  const usableRad = ((spec.arcDeg - SEAT_ARC_MARGIN_DEG) * Math.PI) / 180;
  return perRow > 1 ? (usableRad * rowRadius(spec, row)) / (perRow - 1) : 1;
}

export function spotPosition(
  layout: VenueCategoryLayout,
  spec: VenueSectionSpec,
  row: number,
  col: number,
): [number, number, number] {
  const radius = spec.innerRadius + spec.depth * SPOT_ROW_FRACTIONS[row];
  const angle = spec.angleDeg - spec.arcDeg / 2 + spec.arcDeg * SPOT_COL_FRACTIONS[col];
  const [x, z] = polarToWorld(layout.centerZ, radius, angle);
  return [x, spec.baseY, z];
}

export function seatPosition(
  layout: VenueCategoryLayout,
  spec: VenueSectionSpec,
  row: number,
  col: number,
): [number, number, number] {
  const [x, z] = polarToWorld(layout.centerZ, rowRadius(spec, row), seatAngleDeg(spec, col));
  return [x, rowFloorY(spec, row), z];
}

/**
 * Deterministically marks seats front-to-back as sold out proportional to the
 * real backend ticket `sold / quota` ratio so buyers see live occupancy in 3D.
 */
export function isSeatSoldOut(sec: MappedVenueSection, row: number, col: number): boolean {
  if (sec.soldOut) return true;
  if (sec.soldRatio <= 0) return false;
  const rows = sec.spec.rows ?? 1;
  const perRow = sec.spec.seatsPerRow ?? 1;
  const totalSeats = rows * perRow;
  const soldSeats = Math.round(totalSeats * sec.soldRatio);
  const linearIndex = row * perRow + col;
  return linearIndex < soldSeats;
}

export function computeViewpoint(
  layout: VenueCategoryLayout,
  spec: VenueSectionSpec,
  row: number,
  col: number,
  soldOut = false,
): Viewpoint {
  const lookAt = stageLookTarget(layout);

  if (spec.kind === "seated") {
    const rows = spec.rows ?? 1;
    const perRow = spec.seatsPerRow ?? 1;
    const r = Math.max(0, Math.min(rows - 1, row));
    const c = Math.max(0, Math.min(perRow - 1, col));
    const [x, y, z] = seatPosition(layout, spec, r, c);
    const rowLetter = String.fromCharCode(65 + r);
    const seatNo = c + 1;
    const unit = spec.seatStyle === "sofa" ? "Sofa" : "Kursi";
    return {
      sectionCode: spec.code,
      kind: "seat",
      row: r,
      col: c,
      code: `${spec.code}-${rowLetter}${String(seatNo).padStart(2, "0")}`,
      label: `Baris ${rowLetter} · ${unit} ${seatNo}`,
      soldOut,
      povPos: [x, y + SEAT_EYE_HEIGHT, z],
      povLookAt: lookAt,
    };
  }

  const r = Math.max(0, Math.min(STANDING_ROWS.length - 1, row));
  const c = Math.max(0, Math.min(STANDING_COLS.length - 1, col));
  const [x, y, z] = spotPosition(layout, spec, r, c);
  return {
    sectionCode: spec.code,
    kind: "spot",
    row: r,
    col: c,
    code: `${spec.code} · ${STANDING_ROWS[r]}-${STANDING_COLS[c]}`,
    label: `Berdiri ${STANDING_ROWS[r]} · ${STANDING_COLS[c]}`,
    soldOut,
    povPos: [x, y + STANDING_EYE_HEIGHT, z],
    povLookAt: lookAt,
  };
}

export function defaultViewpoint(layout: VenueCategoryLayout, spec: VenueSectionSpec): Viewpoint {
  if (spec.kind === "seated") {
    const row = Math.min(1, (spec.rows ?? 1) - 1);
    const col = Math.floor(((spec.seatsPerRow ?? 1) - 1) / 2);
    return computeViewpoint(layout, spec, row, col);
  }
  return computeViewpoint(layout, spec, 1, 1);
}

export function overviewCamera(layout: VenueCategoryLayout): {
  position: [number, number, number];
  target: [number, number, number];
  intro: [number, number, number];
} {
  const R = layout.arenaRadius;
  const cz = layout.floorCenterZ;
  return {
    position: [R * 0.72, R * 0.66, cz + R * 1.08],
    target: [0, 1.8, cz - R * 0.12],
    intro: [R * 1.4, R * 1.25, cz + R * 1.85],
  };
}

/* -------------------------------------------------------------------------- */
/*  Ticket → zone mapping                                                     */
/* -------------------------------------------------------------------------- */

function keywordScore(ticketName: string, keywords: string[]): number {
  const name = ticketName.toLowerCase();
  return keywords.reduce((score, keyword) => {
    const escaped = keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(name) ? score + 1 : score;
  }, 0);
}

export function mapTicketsToVenueSections(
  category: EventCategory,
  ticketTypes: TicketType[],
): { layout: VenueCategoryLayout; sections: MappedVenueSection[] } {
  const layout = VENUE_LAYOUTS[category] ?? VENUE_LAYOUTS.konser;
  const byPrice = [...ticketTypes].sort((a, b) => b.price - a.price);
  if (byPrice.length === 0) return { layout, sections: [] };

  const sections = layout.sections.map((spec): MappedVenueSection => {
    let ticket = byPrice[Math.min(spec.tierIndex, byPrice.length - 1)];
    let bestScore = 0;
    for (const candidate of byPrice) {
      const score = keywordScore(candidate.name, spec.match);
      if (score > bestScore) {
        bestScore = score;
        ticket = candidate;
      }
    }
    const remaining = Math.max(0, ticket.quota - ticket.sold);
    const soldRatio = ticket.quota > 0 ? Math.min(1, Math.max(0, ticket.sold / ticket.quota)) : 0;
    return {
      spec,
      ticket,
      remaining,
      soldRatio,
      soldOut: remaining <= 0,
      modeLabel:
        spec.kind === "standing"
          ? spec.baseY > 0.5
            ? "Standing · Elevated Deck"
            : "Standing (Berdiri)"
          : spec.seatStyle === "sofa"
            ? "Seated · Sofa Lounge"
            : layout.seatingMode === "numbered"
              ? "Numbered Seating (Kursi Bernomor)"
              : "Tribun Seated",
    };
  });

  return { layout, sections };
}
