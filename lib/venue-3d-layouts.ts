import type { EventCategory, TicketType } from "@/types/event";

export type ZoneStyleKind = "seated" | "standing" | "deck";

export interface VenueSectionSpec {
  /** Short section code shown on mini-map and HUD, e.g. "A", "B", "C", "201", "PIT". */
  code: string;
  label: string;
  /** Which ticket tier index (0 = highest price, 1 = mid, 2 = entry) this section maps to. */
  tierIndex: number;
  kind: ZoneStyleKind;
  /** Polar placement around the arena center (0 = directly facing stage along +Z, negative = left wing, positive = right wing). */
  angleDeg: number;
  /** Arc span width of the section in degrees (for curved bowl) or linear width if floor. */
  arcDeg: number;
  /** Inner radius from arena center (0, 0, -2). */
  innerRadius: number;
  /** Radial depth of the section. */
  depth: number;
  /** Base elevation (Y) of the first row. */
  baseY: number;
  /** Elevation rise from front row to back row (0 for flat standing floor). */
  riseY: number;
  seatRows?: number;
  seatsPerRow?: number;
  gateLabel: string;
  color: string;
}

export interface VenueCategoryLayout {
  venueTitle: string;
  scaleLabel: string;
  formatLabel: string;
  stageWidth: number;
  stageDepth: number;
  stageHeight: number;
  accentColor: string;
  hasRunway?: boolean;
  hasSecondStage?: boolean;
  hasGates?: boolean;
  isDjBooth?: boolean;
  /** Arena bowl center Z used for polar section placement. */
  centerZ: number;
  stageZ: number;
  overviewPos: [number, number, number];
  overviewTarget: [number, number, number];
  sections: VenueSectionSpec[];
}

export interface SeatSelection {
  sectionCode: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  povPos: [number, number, number];
  povLookAt: [number, number, number];
}

export interface MappedVenueSection {
  spec: VenueSectionSpec;
  ticket: TicketType;
  modeLabel: string;
  remaining: number;
  soldOut: boolean;
  /** Computed 3D world center of this section. */
  worldPos: [number, number, number];
  /** Eye-level POV camera position inside this section facing the stage. */
  povPos: [number, number, number];
  povLookAt: [number, number, number];
}

function polarToWorld(
  centerZ: number,
  radius: number,
  angleDeg: number,
): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [Math.sin(rad) * radius, centerZ + Math.cos(rad) * radius];
}

export const VENUE_LAYOUTS: Record<EventCategory, VenueCategoryLayout> = {
  konser: {
    venueTitle: "Horseshoe Concert Arena",
    scaleLabel: "Skala Arena Stadion",
    formatLabel: "Floor Pit + Lower & Upper Bowl Seated",
    stageWidth: 14,
    stageDepth: 5.5,
    stageHeight: 1.8,
    accentColor: "#f5b82e",
    hasRunway: true,
    centerZ: -2.0,
    stageZ: -11.5,
    overviewPos: [20, 18, 22],
    overviewTarget: [0, 2.2, -1],
    sections: [
      // Tier 0 (Premium / VIP / Front)
      {
        code: "PIT-L",
        label: "Floor Front Kiri",
        tierIndex: 0,
        kind: "standing",
        angleDeg: -26,
        arcDeg: 24,
        innerRadius: 3.5,
        depth: 4.5,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate Floor VIP",
        color: "#f5b82e",
      },
      {
        code: "PIT-C",
        label: "Floor Front Tengah",
        tierIndex: 0,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 24,
        innerRadius: 4.2,
        depth: 4.8,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate Floor VIP",
        color: "#f5b82e",
      },
      {
        code: "PIT-R",
        label: "Floor Front Kanan",
        tierIndex: 0,
        kind: "standing",
        angleDeg: 26,
        arcDeg: 24,
        innerRadius: 3.5,
        depth: 4.5,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate Floor VIP",
        color: "#f5b82e",
      },
      // Tier 1 (Lower Bowl Curved Seated — Sections A, B, C, D, E)
      {
        code: "A",
        label: "Lower Bowl Section A",
        tierIndex: 1,
        kind: "seated",
        angleDeg: -68,
        arcDeg: 26,
        innerRadius: 10.5,
        depth: 5.5,
        baseY: 1.4,
        riseY: 2.8,
        seatRows: 6,
        seatsPerRow: 10,
        gateLabel: "Gate Tribun A",
        color: "#38bdf8",
      },
      {
        code: "B",
        label: "Lower Bowl Section B",
        tierIndex: 1,
        kind: "seated",
        angleDeg: -34,
        arcDeg: 28,
        innerRadius: 11.2,
        depth: 5.5,
        baseY: 1.4,
        riseY: 2.8,
        seatRows: 6,
        seatsPerRow: 11,
        gateLabel: "Gate Tribun B",
        color: "#38bdf8",
      },
      {
        code: "C",
        label: "Lower Bowl Section C",
        tierIndex: 1,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 28,
        innerRadius: 11.5,
        depth: 5.5,
        baseY: 1.4,
        riseY: 2.8,
        seatRows: 6,
        seatsPerRow: 12,
        gateLabel: "Gate Tribun C",
        color: "#38bdf8",
      },
      {
        code: "D",
        label: "Lower Bowl Section D",
        tierIndex: 1,
        kind: "seated",
        angleDeg: 34,
        arcDeg: 28,
        innerRadius: 11.2,
        depth: 5.5,
        baseY: 1.4,
        riseY: 2.8,
        seatRows: 6,
        seatsPerRow: 11,
        gateLabel: "Gate Tribun D",
        color: "#38bdf8",
      },
      {
        code: "E",
        label: "Lower Bowl Section E",
        tierIndex: 1,
        kind: "seated",
        angleDeg: 68,
        arcDeg: 26,
        innerRadius: 10.5,
        depth: 5.5,
        baseY: 1.4,
        riseY: 2.8,
        seatRows: 6,
        seatsPerRow: 10,
        gateLabel: "Gate Tribun E",
        color: "#38bdf8",
      },
      // Tier 2 (Upper Bowl Seated — Sections 201, 202, 203)
      {
        code: "201",
        label: "Upper Bowl 201 (Kiri)",
        tierIndex: 2,
        kind: "seated",
        angleDeg: -42,
        arcDeg: 34,
        innerRadius: 17.5,
        depth: 5.2,
        baseY: 5.0,
        riseY: 3.2,
        seatRows: 6,
        seatsPerRow: 13,
        gateLabel: "Gate Upper 201",
        color: "#a78bfa",
      },
      {
        code: "202",
        label: "Upper Bowl 202 (Tengah)",
        tierIndex: 2,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 36,
        innerRadius: 17.8,
        depth: 5.2,
        baseY: 5.0,
        riseY: 3.2,
        seatRows: 6,
        seatsPerRow: 14,
        gateLabel: "Gate Upper 202",
        color: "#a78bfa",
      },
      {
        code: "203",
        label: "Upper Bowl 203 (Kanan)",
        tierIndex: 2,
        kind: "seated",
        angleDeg: 42,
        arcDeg: 34,
        innerRadius: 17.5,
        depth: 5.2,
        baseY: 5.0,
        riseY: 3.2,
        seatRows: 6,
        seatsPerRow: 13,
        gateLabel: "Gate Upper 203",
        color: "#a78bfa",
      },
    ],
  },
  festival: {
    venueTitle: "Outdoor Festival Grounds",
    scaleLabel: "Skala Lapangan Outdoor",
    formatLabel: "All-Standing · Dibagi Gate & Zona",
    stageWidth: 15,
    stageDepth: 5.5,
    stageHeight: 2.0,
    accentColor: "#fb923c",
    hasSecondStage: true,
    hasGates: true,
    centerZ: -2.0,
    stageZ: -12.0,
    overviewPos: [21, 17, 23],
    overviewTarget: [0, 1.5, 0],
    sections: [
      {
        code: "VVIP",
        label: "VVIP Front Pit",
        tierIndex: 0,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 58,
        innerRadius: 3.2,
        depth: 4.5,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate VVIP Fast Track",
        color: "#f5b82e",
      },
      {
        code: "DECK-L",
        label: "VIP Elevated Deck Kiri",
        tierIndex: 1,
        kind: "deck",
        angleDeg: -38,
        arcDeg: 28,
        innerRadius: 9.8,
        depth: 4.4,
        baseY: 1.6,
        riseY: 0.4,
        gateLabel: "Gate VIP Deck",
        color: "#fb923c",
      },
      {
        code: "DECK-R",
        label: "VIP Elevated Deck Kanan",
        tierIndex: 1,
        kind: "deck",
        angleDeg: 38,
        arcDeg: 28,
        innerRadius: 9.8,
        depth: 4.4,
        baseY: 1.6,
        riseY: 0.4,
        gateLabel: "Gate VIP Deck",
        color: "#fb923c",
      },
      {
        code: "GATE-A",
        label: "Festival GA (Gate A Kiri)",
        tierIndex: 2,
        kind: "standing",
        angleDeg: -22,
        arcDeg: 34,
        innerRadius: 14.5,
        depth: 5.2,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate A (Barat)",
        color: "#38bdf8",
      },
      {
        code: "GATE-B",
        label: "Festival GA (Gate B Kanan)",
        tierIndex: 2,
        kind: "standing",
        angleDeg: 22,
        arcDeg: 34,
        innerRadius: 14.5,
        depth: 5.2,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate B (Timur)",
        color: "#38bdf8",
      },
    ],
  },
  "jazz-akustik": {
    venueTitle: "Symphony Concert Hall",
    scaleLabel: "Skala Auditorium Intim",
    formatLabel: "Full Seated · Orchestra & Balcony",
    stageWidth: 11.5,
    stageDepth: 4.6,
    stageHeight: 1.2,
    accentColor: "#fcd34d",
    centerZ: -2.0,
    stageZ: -10.0,
    overviewPos: [16, 14, 19],
    overviewTarget: [0, 1.8, -1],
    sections: [
      {
        code: "ORCH-L",
        label: "Orchestra Kiri",
        tierIndex: 0,
        kind: "seated",
        angleDeg: -34,
        arcDeg: 28,
        innerRadius: 5.5,
        depth: 5.0,
        baseY: 0.5,
        riseY: 1.2,
        seatRows: 6,
        seatsPerRow: 9,
        gateLabel: "Pintu Orchestra A",
        color: "#f5b82e",
      },
      {
        code: "ORCH-C",
        label: "Orchestra Tengah (VIP)",
        tierIndex: 0,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 30,
        innerRadius: 5.5,
        depth: 5.0,
        baseY: 0.5,
        riseY: 1.2,
        seatRows: 6,
        seatsPerRow: 10,
        gateLabel: "Pintu Orchestra Utama",
        color: "#f5b82e",
      },
      {
        code: "ORCH-R",
        label: "Orchestra Kanan",
        tierIndex: 0,
        kind: "seated",
        angleDeg: 34,
        arcDeg: 28,
        innerRadius: 5.5,
        depth: 5.0,
        baseY: 0.5,
        riseY: 1.2,
        seatRows: 6,
        seatsPerRow: 9,
        gateLabel: "Pintu Orchestra B",
        color: "#f5b82e",
      },
      {
        code: "BALC-L",
        label: "Balcony Kiri Lt. 2",
        tierIndex: 1,
        kind: "seated",
        angleDeg: -36,
        arcDeg: 32,
        innerRadius: 12.2,
        depth: 4.6,
        baseY: 3.6,
        riseY: 2.0,
        seatRows: 5,
        seatsPerRow: 11,
        gateLabel: "Pintu Balkon Kiri",
        color: "#a78bfa",
      },
      {
        code: "BALC-C",
        label: "Balcony Tengah Lt. 2",
        tierIndex: 1,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 32,
        innerRadius: 12.5,
        depth: 4.6,
        baseY: 3.6,
        riseY: 2.0,
        seatRows: 5,
        seatsPerRow: 12,
        gateLabel: "Pintu Balkon Tengah",
        color: "#a78bfa",
      },
      {
        code: "BALC-R",
        label: "Balcony Kanan Lt. 2",
        tierIndex: 1,
        kind: "seated",
        angleDeg: 36,
        arcDeg: 32,
        innerRadius: 12.2,
        depth: 4.6,
        baseY: 3.6,
        riseY: 2.0,
        seatRows: 5,
        seatsPerRow: 11,
        gateLabel: "Pintu Balkon Kanan",
        color: "#a78bfa",
      },
    ],
  },
  "indie-rock": {
    venueTitle: "Live Rock Hall",
    scaleLabel: "Skala Live Hall",
    formatLabel: "Mosh / Standing Pit + Tribun Samping",
    stageWidth: 12.5,
    stageDepth: 4.8,
    stageHeight: 1.6,
    accentColor: "#f97316",
    centerZ: -2.0,
    stageZ: -10.8,
    overviewPos: [18, 15, 20],
    overviewTarget: [0, 1.8, -1],
    sections: [
      {
        code: "FRONT",
        label: "Front Pit Soundcheck",
        tierIndex: 0,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 52,
        innerRadius: 3.2,
        depth: 3.8,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate VVIP Pit",
        color: "#f5b82e",
      },
      {
        code: "PIT",
        label: "Main Standing Pit",
        tierIndex: 1,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 64,
        innerRadius: 7.4,
        depth: 4.8,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Gate Pit Utama",
        color: "#f97316",
      },
      {
        code: "TRIB-L",
        label: "Tribun Samping Kiri",
        tierIndex: 2,
        kind: "seated",
        angleDeg: -56,
        arcDeg: 32,
        innerRadius: 12.2,
        depth: 4.8,
        baseY: 2.2,
        riseY: 2.4,
        seatRows: 5,
        seatsPerRow: 10,
        gateLabel: "Gate Tribun Kiri",
        color: "#a78bfa",
      },
      {
        code: "TRIB-C",
        label: "Tribun Belakang Tengah",
        tierIndex: 2,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 40,
        innerRadius: 13.4,
        depth: 4.8,
        baseY: 2.4,
        riseY: 2.4,
        seatRows: 5,
        seatsPerRow: 12,
        gateLabel: "Gate Tribun Tengah",
        color: "#a78bfa",
      },
      {
        code: "TRIB-R",
        label: "Tribun Samping Kanan",
        tierIndex: 2,
        kind: "seated",
        angleDeg: 56,
        arcDeg: 32,
        innerRadius: 12.2,
        depth: 4.8,
        baseY: 2.2,
        riseY: 2.4,
        seatRows: 5,
        seatsPerRow: 10,
        gateLabel: "Gate Tribun Kanan",
        color: "#a78bfa",
      },
    ],
  },
  "edm-dj": {
    venueTitle: "360° Electronic Club Arena",
    scaleLabel: "Skala Club & Warehouse",
    formatLabel: "DJ Booth + Dancefloor + VIP Sofa Deck",
    stageWidth: 11.0,
    stageDepth: 4.2,
    stageHeight: 2.2,
    accentColor: "#38bdf8",
    isDjBooth: true,
    centerZ: -2.0,
    stageZ: -10.2,
    overviewPos: [17, 14, 19],
    overviewTarget: [0, 2.0, -1],
    sections: [
      {
        code: "STAGE-L",
        label: "VVIP Stage Side Kiri",
        tierIndex: 0,
        kind: "standing",
        angleDeg: -42,
        arcDeg: 26,
        innerRadius: 4.5,
        depth: 3.4,
        baseY: 0.6,
        riseY: 0,
        gateLabel: "VVIP Booth Access",
        color: "#f5b82e",
      },
      {
        code: "STAGE-R",
        label: "VVIP Stage Side Kanan",
        tierIndex: 0,
        kind: "standing",
        angleDeg: 42,
        arcDeg: 26,
        innerRadius: 4.5,
        depth: 3.4,
        baseY: 0.6,
        riseY: 0,
        gateLabel: "VVIP Booth Access",
        color: "#f5b82e",
      },
      {
        code: "SOFA-L",
        label: "VIP Sofa Deck Kiri",
        tierIndex: 1,
        kind: "deck",
        angleDeg: -40,
        arcDeg: 30,
        innerRadius: 11.8,
        depth: 4.0,
        baseY: 1.8,
        riseY: 0.4,
        gateLabel: "VIP Sofa Lounge",
        color: "#a78bfa",
      },
      {
        code: "SOFA-R",
        label: "VIP Sofa Deck Kanan",
        tierIndex: 1,
        kind: "deck",
        angleDeg: 40,
        arcDeg: 30,
        innerRadius: 11.8,
        depth: 4.0,
        baseY: 1.8,
        riseY: 0.4,
        gateLabel: "VIP Sofa Lounge",
        color: "#a78bfa",
      },
      {
        code: "FLOOR",
        label: "Main Dancefloor",
        tierIndex: 2,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 62,
        innerRadius: 4.8,
        depth: 6.2,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Main Dancefloor Gate",
        color: "#38bdf8",
      },
    ],
  },
  showcase: {
    venueTitle: "Intimate Showcase Theater",
    scaleLabel: "Skala Intimate Theater",
    formatLabel: "Panggung Dekat · Front Seated & Standing",
    stageWidth: 9.5,
    stageDepth: 3.8,
    stageHeight: 1.0,
    accentColor: "#fbbf24",
    centerZ: -1.5,
    stageZ: -8.5,
    overviewPos: [13, 11, 15],
    overviewTarget: [0, 1.4, -1],
    sections: [
      {
        code: "VIP-L",
        label: "VIP Seated Kiri",
        tierIndex: 0,
        kind: "seated",
        angleDeg: -30,
        arcDeg: 26,
        innerRadius: 4.2,
        depth: 3.8,
        baseY: 0.4,
        riseY: 0.8,
        seatRows: 4,
        seatsPerRow: 7,
        gateLabel: "Baris Depan VIP",
        color: "#f5b82e",
      },
      {
        code: "VIP-C",
        label: "VIP Seated Tengah",
        tierIndex: 0,
        kind: "seated",
        angleDeg: 0,
        arcDeg: 28,
        innerRadius: 4.2,
        depth: 3.8,
        baseY: 0.4,
        riseY: 0.8,
        seatRows: 4,
        seatsPerRow: 8,
        gateLabel: "Baris Depan VIP",
        color: "#f5b82e",
      },
      {
        code: "VIP-R",
        label: "VIP Seated Kanan",
        tierIndex: 0,
        kind: "seated",
        angleDeg: 30,
        arcDeg: 26,
        innerRadius: 4.2,
        depth: 3.8,
        baseY: 0.4,
        riseY: 0.8,
        seatRows: 4,
        seatsPerRow: 7,
        gateLabel: "Baris Depan VIP",
        color: "#f5b82e",
      },
      {
        code: "GA",
        label: "Intimate Standing Area",
        tierIndex: 1,
        kind: "standing",
        angleDeg: 0,
        arcDeg: 66,
        innerRadius: 8.6,
        depth: 4.0,
        baseY: 0.2,
        riseY: 0,
        gateLabel: "Pintu Utama",
        color: "#38bdf8",
      },
    ],
  },
};

export function mapTicketsToVenueSections(
  category: EventCategory,
  ticketTypes: TicketType[],
): { layout: VenueCategoryLayout; sections: MappedVenueSection[] } {
  const layout = VENUE_LAYOUTS[category] ?? VENUE_LAYOUTS.konser;
  const sorted = [...ticketTypes].sort((a, b) => b.price - a.price);
  if (sorted.length === 0) return { layout, sections: [] };

  const stageTarget: [number, number, number] = [0, layout.stageHeight + 1.4, layout.stageZ];

  const sections: MappedVenueSection[] = layout.sections.map((spec) => {
    const ticket = sorted[Math.min(spec.tierIndex, sorted.length - 1)];
    const remaining = Math.max(0, ticket.quota - ticket.sold);
    const midRadius = spec.innerRadius + spec.depth * 0.52;
    const [wx, wz] = polarToWorld(layout.centerZ, midRadius, spec.angleDeg);
    const midY = spec.baseY + spec.riseY * 0.55;
    const eyeOffset = spec.kind === "seated" ? 1.15 : 1.65;

    const modeLabel =
      spec.kind === "seated"
        ? "Seated (Kursi Tribun)"
        : spec.kind === "deck"
          ? "Elevated Deck"
          : "Standing (Berdiri)";

    return {
      spec,
      ticket,
      modeLabel,
      remaining,
      soldOut: remaining <= 0,
      worldPos: [wx, midY, wz],
      povPos: [wx, midY + eyeOffset, wz],
      povLookAt: stageTarget,
    };
  });

  return { layout, sections };
}
