"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  computeViewpoint,
  isSeatSoldOut,
  overviewCamera,
  polarToWorld,
  rowFloorY,
  seatPosition,
  seatSpacing,
  spotPosition,
  stageLookTarget,
  STANDING_COLS,
  STANDING_ROWS,
  type MappedVenueSection,
  type VenueCategoryLayout,
  type Viewpoint,
} from "@/lib/venue-3d-layouts";

interface Venue3DCanvasProps {
  layout: VenueCategoryLayout;
  sections: MappedVenueSection[];
  selectedSectionCode: string | null;
  selectedViewpoint: Viewpoint | null;
  onSelectSection: (sectionCode: string, viewpoint?: Viewpoint | null) => void;
}

/** Deterministic pseudo-random [0, 1) so crowd placement never jitters across mounts. */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Curved annular sector slab used for risers, balconies, decks and standing zones. */
function createCurvedSectorGeometry(
  innerR: number,
  outerR: number,
  angleDeg: number,
  arcDeg: number,
  height: number,
): THREE.ExtrudeGeometry {
  const gap = Math.min(2.4, arcDeg * 0.12);
  const halfArc = ((arcDeg - gap) * Math.PI) / 360;
  const centerRad = (angleDeg * Math.PI) / 180;
  const start = centerRad - halfArc;
  const end = centerRad + halfArc;
  const segments = 16;

  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = start + ((end - start) * i) / segments;
    const x = Math.sin(a) * outerR;
    const y = Math.cos(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = start + ((end - start) * i) / segments;
    const x = Math.sin(a) * innerR;
    const y = Math.cos(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.scale(1, 1, -1);
  return geo;
}

/** Crisp floating label sprite rendered onto a small offscreen canvas. */
function createLabelSprite(text: string, accent: string, scale = 2.4): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(6, 11, 25, 0.84)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 8, 244, 48, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 33);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale * 2, scale * 0.5, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function Venue3DCanvas({
  layout,
  sections,
  selectedSectionCode,
  selectedViewpoint,
  onSelectSection,
}: Venue3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  const cam = overviewCamera(layout);
  const desiredCamPos = useRef(new THREE.Vector3(...cam.position));
  const desiredTarget = useRef(new THREE.Vector3(...cam.target));
  const desiredFov = useRef(46);
  const isTransitioning = useRef(true);
  const isPovMode = useRef(false);
  const selectedCodeRef = useRef<string | null>(selectedSectionCode);
  const selectedViewpointCodeRef = useRef<string | null>(selectedViewpoint?.code ?? null);
  const onSelectRef = useRef(onSelectSection);

  useEffect(() => {
    onSelectRef.current = onSelectSection;
  }, [onSelectSection]);

  useEffect(() => {
    selectedCodeRef.current = selectedSectionCode;
    selectedViewpointCodeRef.current = selectedViewpoint?.code ?? null;

    if (selectedViewpoint) {
      isPovMode.current = true;
      const eye = new THREE.Vector3(...selectedViewpoint.povPos);
      const look = new THREE.Vector3(...selectedViewpoint.povLookAt);
      const dir = look.clone().sub(eye).normalize().multiplyScalar(0.18);
      desiredCamPos.current.copy(eye);
      desiredTarget.current.copy(eye).add(dir);
      desiredFov.current = layout.scale === "massive" ? 58 : 62;
    } else {
      isPovMode.current = false;
      const overview = overviewCamera(layout);
      desiredCamPos.current.set(...overview.position);
      desiredTarget.current.set(...overview.target);
      desiredFov.current = 46;
    }
    isTransitioning.current = true;
  }, [selectedSectionCode, selectedViewpoint, layout]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => setWebglError(true));
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const overview = overviewCamera(layout);
    const R = layout.arenaRadius;
    const fz = layout.floorCenterZ;

    const scene = new THREE.Scene();
    const bgHex = layout.outdoor ? "#071022" : layout.stageStyle === "acoustic" ? "#0d0b14" : "#060b19";
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, layout.outdoor ? 0.0055 : 0.0085);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, R * 6 + 60);
    // Start slightly wider for a crisp opening glide-in animation
    camera.position.set(...overview.intro);
    desiredCamPos.current.set(...overview.position);
    desiredTarget.current.set(...overview.target);
    isTransitioning.current = true;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.minDistance = 0.05;
    controls.maxDistance = R * 2.4;
    controls.target.set(...overview.target);
    controls.update();

    const handleControlStart = () => {
      isTransitioning.current = false;
    };
    controls.addEventListener("start", handleControlStart);

    // ──────────────────────────────────────────────────────────
    // LIGHTING & VENUE ARCHITECTURE (6 DISTINCT SCALES)
    // ──────────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(layout.stageStyle === "acoustic" ? "#fde68a" : "#94a3b8", 0.72));
    scene.add(new THREE.HemisphereLight("#e2e8f0", "#0f172a", 0.58));

    const stageSpot = new THREE.PointLight(layout.accentColor, R * 2.4, R * 2.8);
    stageSpot.position.set(0, layout.stageHeight + 6.5, layout.stageZ + 2.8);
    scene.add(stageSpot);

    const fillLight = new THREE.DirectionalLight("#93c5fd", 0.68);
    fillLight.position.set(-R * 0.6, R * 0.9, fz + R * 0.6);
    scene.add(fillLight);

    // Floor surface (grass field for outdoor festival, warm wood for acoustic/intimate, slate arena for others)
    const floorColor = layout.outdoor
      ? "#0d2219"
      : layout.stageStyle === "acoustic" || layout.stageStyle === "intimate"
        ? "#18131d"
        : "#0b1329";
    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(R + 4, 56),
      new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.92, metalness: 0.06 }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, fz);
    scene.add(floorMesh);

    if (layout.outdoor) {
      // Outdoor night sky stars + perimeter festival fencing
      const starCount = 260;
      const starPos = new Float32Array(starCount * 3);
      const rand = seededRandom(42);
      for (let i = 0; i < starCount; i++) {
        const theta = rand() * Math.PI * 2;
        const phi = rand() * Math.PI * 0.38;
        const dist = R * 2.6;
        starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * dist;
        starPos[i * 3 + 1] = Math.cos(phi) * dist * 0.7 + 12;
        starPos[i * 3 + 2] = fz + Math.sin(phi) * Math.sin(theta) * dist;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      scene.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ color: "#e2e8f0", size: 0.45, transparent: true, opacity: 0.75 }),
        ),
      );

      const fence = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 1, R + 1, 2.2, 48, 1, true),
        new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.9, side: THREE.DoubleSide }),
      );
      fence.position.set(0, 1.1, fz);
      scene.add(fence);
    } else {
      // Indoor venue enclosure + architectural ceiling ring
      const wallHeight = layout.scale === "large" ? 16 : layout.scale === "intimate" ? 8 : 12;
      const wallColor = layout.stageStyle === "acoustic" ? "#1c1522" : "#091024";
      const arenaWall = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 2.5, R + 2.5, wallHeight, 48, 1, true),
        new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.94, side: THREE.BackSide }),
      );
      arenaWall.position.set(0, wallHeight / 2, fz);
      scene.add(arenaWall);

      const ceilingRing = new THREE.Mesh(
        new THREE.TorusGeometry(R * 0.72, 0.22, 8, 48),
        new THREE.MeshStandardMaterial({
          color: "#334155",
          emissive: layout.accentColor,
          emissiveIntensity: 0.25,
          metalness: 0.7,
        }),
      );
      ceilingRing.rotation.x = Math.PI / 2;
      ceilingRing.position.set(0, wallHeight - 1.2, fz);
      scene.add(ceilingRing);
    }

    // ──────────────────────────────────────────────────────────
    // CATEGORY-SPECIFIC STAGE PRODUCTION & ANIMATED RIGS
    // ──────────────────────────────────────────────────────────
    const stageGroup = new THREE.Group();
    const sz = layout.stageZ;
    const sh = layout.stageHeight;
    const sw = layout.stageWidth;
    const sd = layout.stageDepth;
    const stageTarget = stageLookTarget(layout);

    const stageDeckColor =
      layout.stageStyle === "acoustic" || layout.stageStyle === "intimate" ? "#3b271c" : "#1e293b";
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(sw, sh, sd),
      new THREE.MeshStandardMaterial({ color: stageDeckColor, roughness: 0.48, metalness: 0.35 }),
    );
    deck.position.set(0, sh / 2, sz);
    stageGroup.add(deck);

    // Stage front LED lip
    const lipMat = new THREE.MeshStandardMaterial({
      color: layout.accentColor,
      emissive: layout.accentColor,
      emissiveIntensity: 0.9,
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.15, 0.16, 0.18), lipMat);
    lip.position.set(0, sh, sz + sd / 2);
    stageGroup.add(lip);

    // Main backdrop LED screen
    const ledH = layout.scale === "massive" ? 6.2 : layout.scale === "large" ? 5.2 : layout.scale === "intimate" ? 2.8 : 4.0;
    const mainLedMat = new THREE.MeshStandardMaterial({
      color: layout.accentColor,
      emissive: layout.accentColor,
      emissiveIntensity: 0.52,
      roughness: 0.22,
    });
    const mainLed = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.74, ledH, 0.3), mainLedMat);
    mainLed.position.set(0, sh + ledH / 2 + 0.4, sz - sd / 2 + 0.35);
    stageGroup.add(mainLed);

    // Truss towers + overhead rig
    const trussH = ledH + 2.2;
    const trussMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.8, roughness: 0.25 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(sw + 3.4, 0.42, 0.42), trussMat);
    topBar.position.set(0, sh + trussH, sz + 0.4);
    stageGroup.add(topBar);

    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.4, sh + trussH, 0.4), trussMat);
      tower.position.set(side * (sw / 2 + 0.3), (sh + trussH) / 2, sz - sd / 2 + 0.4);
      stageGroup.add(tower);

      const pa = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.0, 0.75), trussMat);
      pa.position.set(side * (sw / 2 - 0.5), sh + trussH - 1.5, sz + sd / 2 - 0.3);
      stageGroup.add(pa);
    }

    // Main stage label
    const stageLabel = createLabelSprite(
      layout.stageStyle === "dj" ? "360° DJ BOOTH" : "MAIN STAGE",
      layout.accentColor,
      layout.scale === "massive" ? 3.2 : layout.scale === "intimate" ? 1.8 : 2.4,
    );
    stageLabel.position.set(0, sh + trussH + 1.4, sz);
    stageGroup.add(stageLabel);

    // Stage beams / lasers
    const beams: THREE.Mesh[] = [];
    const lasers: THREE.Mesh[] = [];
    const beamCount = layout.stageStyle === "intimate" ? 2 : layout.stageStyle === "dj" ? 5 : 3;
    const beamGeo = new THREE.ConeGeometry(
      layout.scale === "massive" ? 3.4 : 2.3,
      layout.scale === "intimate" ? 5.5 : 8.6,
      14,
      1,
      true,
    );
    const beamMat = new THREE.MeshBasicMaterial({
      color: layout.accentColor,
      transparent: true,
      opacity: layout.stageStyle === "acoustic" ? 0.06 : 0.095,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < beamCount; i++) {
      const frac = i / (beamCount - 1) - 0.5;
      const bx = frac * sw * 0.72;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(bx, sh + trussH - 2.6, sz + 1.2);
      beam.rotation.x = 0.28;
      beam.rotation.z = -frac * 0.35;
      stageGroup.add(beam);
      beams.push(beam);
    }

    // Category-specific signature stage elements
    if (layout.stageStyle === "arena") {
      // Wide IMAG screens + central catwalk runway
      const imagMat = new THREE.MeshStandardMaterial({
        color: "#38bdf8",
        emissive: "#38bdf8",
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      for (const side of [-1, 1]) {
        const imag = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 0.24), imagMat);
        imag.position.set(side * (sw * 0.54 + 2.2), sh + 3.4, sz - sd / 2 + 1.5);
        imag.rotation.y = -side * 0.3;
        stageGroup.add(imag);
      }
      const runway = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, sh * 0.8, 7.2),
        new THREE.MeshStandardMaterial({
          color: "#1e293b",
          emissive: layout.accentColor,
          emissiveIntensity: 0.14,
        }),
      );
      runway.position.set(0, (sh * 0.8) / 2, sz + sd / 2 + 3.6);
      stageGroup.add(runway);
    }

    if (layout.stageStyle === "festival") {
      // Twin festival IMAG screens + Second Stage + FOH tower + Entrance Gate arches
      const imagMat = new THREE.MeshStandardMaterial({
        color: "#fb923c",
        emissive: "#fb923c",
        emissiveIntensity: 0.42,
      });
      for (const side of [-1, 1]) {
        const imag = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.8, 0.25), imagMat);
        imag.position.set(side * (sw * 0.54 + 2.8), sh + 4.0, sz - sd / 2 + 1.6);
        imag.rotation.y = -side * 0.25;
        stageGroup.add(imag);
      }

      // Second Stage on the east flank
      const secondStage = new THREE.Mesh(
        new THREE.BoxGeometry(4.5, 1.5, 10),
        new THREE.MeshStandardMaterial({ color: "#1e293b", emissive: "#fb923c", emissiveIntensity: 0.25 }),
      );
      secondStage.position.set(27, 0.75, 4);
      stageGroup.add(secondStage);
      const secondLabel = createLabelSprite("SECOND STAGE", "#fb923c", 2.4);
      secondLabel.position.set(27, 5.2, 4);
      stageGroup.add(secondLabel);

      // Central FOH Audio & Lighting Tower
      const fohBase = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 3.2, 3.6),
        new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.6 }),
      );
      fohBase.position.set(0, 1.6, 17.5);
      stageGroup.add(fohBase);
      const fohLabel = createLabelSprite("FOH TOWER", "#94a3b8", 2.0);
      fohLabel.position.set(0, 5.0, 17.5);
      stageGroup.add(fohLabel);

      // Gate A / Gate B / VVIP Fast Track Arches
      const gateMat = new THREE.MeshStandardMaterial({
        color: "#f5b82e",
        emissive: "#f5b82e",
        emissiveIntensity: 0.45,
      });
      const gateSpecs: Array<[string, number, number]> = [
        ["GATE A", -16, 26],
        ["GATE B", 0, 29],
        ["GATE C", 16, 26],
        ["VVIP FAST TRACK", -16, -2],
      ];
      for (const [label, gx, gz] of gateSpecs) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.6), gateMat);
        arch.position.set(gx, 4.2, gz);
        stageGroup.add(arch);
        for (const p of [-2.4, 2.4]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.2, 0.42), trussMat);
          pillar.position.set(gx + p, 2.1, gz);
          stageGroup.add(pillar);
        }
        const gSprite = createLabelSprite(label, "#f5b82e", 2.0);
        gSprite.position.set(gx, 5.6, gz);
        stageGroup.add(gSprite);
      }
    }

    if (layout.stageStyle === "acoustic") {
      // Grand piano silhouette + warm acoustic backdrop panels
      const pianoBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.95, 1.5),
        new THREE.MeshStandardMaterial({ color: "#09090b", roughness: 0.15, metalness: 0.7 }),
      );
      pianoBody.position.set(-1.8, sh + 0.48, sz + 0.3);
      stageGroup.add(pianoBody);
      const pianoLid = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.08, 1.4),
        new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.12, metalness: 0.8 }),
      );
      pianoLid.position.set(-1.8, sh + 1.25, sz + 0.1);
      pianoLid.rotation.z = 0.35;
      stageGroup.add(pianoLid);
    }

    if (layout.stageStyle === "rock") {
      // Drum riser + twin Marshall-style guitar amp stacks
      const drumRiser = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.55, 2.2),
        new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.6 }),
      );
      drumRiser.position.set(0, sh + 0.28, sz - 0.5);
      stageGroup.add(drumRiser);
      for (const side of [-1, 1]) {
        const amp = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.9, 0.8),
          new THREE.MeshStandardMaterial({ color: "#18181b", emissive: "#f97316", emissiveIntensity: 0.12 }),
        );
        amp.position.set(side * 4.2, sh + 0.95, sz - 0.6);
        stageGroup.add(amp);
      }
    }

    if (layout.stageStyle === "dj") {
      // Elevated glowing DJ Booth + 360° curved LED ring + animated neon laser beams
      const booth = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.5, 1.7),
        new THREE.MeshStandardMaterial({
          color: "#0ea5e9",
          emissive: "#38bdf8",
          emissiveIntensity: 0.85,
          roughness: 0.2,
        }),
      );
      booth.position.set(0, sh + 0.75, sz + 0.65);
      stageGroup.add(booth);

      const ledRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.18, 10, 40),
        new THREE.MeshStandardMaterial({ color: "#a78bfa", emissive: "#a78bfa", emissiveIntensity: 0.9 }),
      );
      ledRing.position.set(0, sh + 3.6, sz - 0.8);
      stageGroup.add(ledRing);

      const laserGeo = new THREE.CylinderGeometry(0.035, 0.035, 24, 6);
      const laserColors = ["#38bdf8", "#a78bfa", "#f472b6", "#22d3ee"];
      for (let i = 0; i < 6; i++) {
        const laserMat = new THREE.MeshBasicMaterial({
          color: laserColors[i % laserColors.length],
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        });
        const laser = new THREE.Mesh(laserGeo, laserMat);
        laser.position.set((i - 2.5) * 1.9, sh + 3.4, sz + 0.5);
        laser.rotation.x = Math.PI * 0.38;
        stageGroup.add(laser);
        lasers.push(laser);
      }
    }

    if (layout.stageStyle === "intimate") {
      // Warm intimate stage carpet + central acoustic mic stand
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.04, 2.2),
        new THREE.MeshStandardMaterial({ color: "#7c2d12", roughness: 0.95 }),
      );
      rug.position.set(0, sh + 0.02, sz + 0.2);
      stageGroup.add(rug);

      const micStand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.45, 8),
        trussMat,
      );
      micStand.position.set(0, sh + 0.72, sz + 0.65);
      stageGroup.add(micStand);
    }

    scene.add(stageGroup);

    // ──────────────────────────────────────────────────────────
    // SECTIONS: CHAIRS, SOFAS & STANDING ZONES (ZERO CROWD, LIVE SOLD-OUT)
    // ──────────────────────────────────────────────────────────
    const sectionMeshes: THREE.Mesh[] = [];
    const sectionMaterials = new Map<string, THREE.MeshStandardMaterial[]>();
    const seatRecords: Viewpoint[] = [];
    const seatBaseColors: THREE.Color[] = [];
    const sofaRecords: Viewpoint[] = [];
    const sofaBaseColors: THREE.Color[] = [];
    const spotRecords: Viewpoint[] = [];
    const spotBaseColors: THREE.Color[] = [];

    let totalChairs = 0;
    let totalSofas = 0;
    let totalSpots = 0;

    for (const sec of sections) {
      const { spec } = sec;
      if (spec.kind === "seated") {
        const count = (spec.rows ?? 1) * (spec.seatsPerRow ?? 1);
        if (spec.seatStyle === "sofa") totalSofas += count;
        else totalChairs += count;
      } else {
        totalSpots += STANDING_ROWS.length * STANDING_COLS.length;
      }
    }

    // 1. Chair InstancedMeshes (pedestal leg + cushion + angled backrest)
    const legGeo = new THREE.BoxGeometry(0.1, 0.28, 0.1);
    const legMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.4 });
    const cushionGeo = new THREE.BoxGeometry(0.46, 0.1, 0.42);
    const backrestGeo = new THREE.BoxGeometry(0.46, 0.46, 0.08);
    const chairMat = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.12 });

    const legInst = totalChairs > 0 ? new THREE.InstancedMesh(legGeo, legMat, totalChairs) : null;
    const cushionInst = totalChairs > 0 ? new THREE.InstancedMesh(cushionGeo, chairMat, totalChairs) : null;
    const backrestInst = totalChairs > 0 ? new THREE.InstancedMesh(backrestGeo, chairMat, totalChairs) : null;

    // 2. VIP Sofa InstancedMeshes (wide cushioned seat + plush backrest for EDM Sofa Deck)
    const sofaBaseGeo = new THREE.BoxGeometry(1.18, 0.36, 0.62);
    const sofaBackGeo = new THREE.BoxGeometry(1.18, 0.42, 0.18);
    const sofaMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.18 });
    const sofaBaseInst = totalSofas > 0 ? new THREE.InstancedMesh(sofaBaseGeo, sofaMat, totalSofas) : null;
    const sofaBackInst = totalSofas > 0 ? new THREE.InstancedMesh(sofaBackGeo, sofaMat, totalSofas) : null;

    // 3. Standing Viewpoint Pads (clickable rings inside standing zones)
    const spotPadGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.08, 18);
    const spotPadMat = new THREE.MeshStandardMaterial({
      roughness: 0.3,
      metalness: 0.2,
      emissive: "#ffffff",
      emissiveIntensity: 0.18,
    });
    const spotPadInst = totalSpots > 0 ? new THREE.InstancedMesh(spotPadGeo, spotPadMat, totalSpots) : null;

    const dummy = new THREE.Object3D();
    const localMatrix = new THREE.Matrix4();
    const worldMatrix = new THREE.Matrix4();
    const tiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0, 0));
    const identityQuat = new THREE.Quaternion();
    const unitScale = new THREE.Vector3(1, 1, 1);
    const soldOutSeatColor = new THREE.Color("#475569");
    const soldOutBackColor = new THREE.Color("#991b1b");

    let chairIdx = 0;
    let sofaIdx = 0;
    let spotIdx = 0;

    for (const sec of sections) {
      const { spec } = sec;
      const mats: THREE.MeshStandardMaterial[] = [];

      // Floating section label
      const midR = spec.innerRadius + spec.depth * 0.5;
      const [lx, lz] = polarToWorld(layout.centerZ, midR, spec.angleDeg);
      const labelSprite = createLabelSprite(
        sec.soldOut ? `${spec.code} · SOLD` : spec.code,
        sec.soldOut ? "#ef4444" : spec.color,
        layout.scale === "massive" ? 2.4 : layout.scale === "intimate" ? 1.35 : 1.75,
      );
      labelSprite.position.set(lx, spec.baseY + spec.riseY + 2.2, lz);
      scene.add(labelSprite);

      if (spec.kind === "seated") {
        const rows = spec.rows ?? 4;
        const perRow = spec.seatsPerRow ?? 8;
        const rowDepth = spec.depth / rows;
        const availColor = new THREE.Color(spec.color);

        for (let r = 0; r < rows; r++) {
          const rInner = spec.innerRadius + r * rowDepth;
          const rOuter = rInner + rowDepth + 0.04;
          const tierY = rowFloorY(spec, r);
          const riserThickness = 0.38;

          const riserGeo = createCurvedSectorGeometry(rInner, rOuter, spec.angleDeg, spec.arcDeg, riserThickness);
          const riserMat = new THREE.MeshStandardMaterial({
            color: "#1e293b",
            emissive: sec.soldOut ? "#7f1d1d" : spec.color,
            emissiveIntensity: 0.13,
            roughness: 0.78,
          });
          const riser = new THREE.Mesh(riserGeo, riserMat);
          riser.position.set(0, tierY - riserThickness, layout.centerZ);
          riser.userData.sectionCode = spec.code;
          scene.add(riser);
          sectionMeshes.push(riser);
          mats.push(riserMat);

          const spacing = seatSpacing(spec, r);
          const chairScaleX = Math.max(0.65, Math.min(1.05, spacing / 0.58));
          const chairScaleVec = new THREE.Vector3(chairScaleX, 1, 1);

          for (let c = 0; c < perRow; c++) {
            const [sx, sy, szSeat] = seatPosition(layout, spec, r, c);
            dummy.position.set(sx, sy, szSeat);
            dummy.scale.set(1, 1, 1);
            dummy.lookAt(0, sy, layout.stageZ);
            dummy.updateMatrix();

            const seatSold = isSeatSoldOut(sec, r, c);
            const vp = computeViewpoint(layout, spec, r, c, seatSold);
            const seatCushionCol = seatSold ? soldOutSeatColor : availColor;
            const seatBackCol = seatSold ? soldOutBackColor : availColor;

            if (spec.seatStyle === "sofa" && sofaBaseInst && sofaBackInst) {
              const sofaScaleX = Math.max(0.75, Math.min(1.15, spacing / 1.35));
              const sVec = new THREE.Vector3(sofaScaleX, 1, 1);

              localMatrix.compose(new THREE.Vector3(0, 0.18, 0.04), identityQuat, sVec);
              worldMatrix.multiplyMatrices(dummy.matrix, localMatrix);
              sofaBaseInst.setMatrixAt(sofaIdx, worldMatrix);
              sofaBaseInst.setColorAt(sofaIdx, seatCushionCol);

              localMatrix.compose(new THREE.Vector3(0, 0.48, -0.24), tiltQuat, sVec);
              worldMatrix.multiplyMatrices(dummy.matrix, localMatrix);
              sofaBackInst.setMatrixAt(sofaIdx, worldMatrix);
              sofaBackInst.setColorAt(sofaIdx, seatBackCol);

              sofaRecords.push(vp);
              sofaBaseColors.push(seatBackCol);
              sofaIdx++;
            } else if (legInst && cushionInst && backrestInst) {
              localMatrix.compose(new THREE.Vector3(0, 0.14, 0), identityQuat, unitScale);
              worldMatrix.multiplyMatrices(dummy.matrix, localMatrix);
              legInst.setMatrixAt(chairIdx, worldMatrix);

              localMatrix.compose(new THREE.Vector3(0, 0.3, 0.04), identityQuat, chairScaleVec);
              worldMatrix.multiplyMatrices(dummy.matrix, localMatrix);
              cushionInst.setMatrixAt(chairIdx, worldMatrix);
              cushionInst.setColorAt(chairIdx, seatCushionCol);

              localMatrix.compose(new THREE.Vector3(0, 0.56, -0.17), tiltQuat, chairScaleVec);
              worldMatrix.multiplyMatrices(dummy.matrix, localMatrix);
              backrestInst.setMatrixAt(chairIdx, worldMatrix);
              backrestInst.setColorAt(chairIdx, seatBackCol);

              seatRecords.push(vp);
              seatBaseColors.push(seatBackCol);
              chairIdx++;
            }
          }
        }
      } else {
        // Standing floor or elevated VIP deck
        const isElevatedDeck = spec.baseY > 0.5;
        const slabHeight = isElevatedDeck ? 0.55 : 0.2;
        const slabGeo = createCurvedSectorGeometry(
          spec.innerRadius,
          spec.innerRadius + spec.depth,
          spec.angleDeg,
          spec.arcDeg,
          slabHeight,
        );
        const slabMat = new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 0.2,
          roughness: 0.55,
          transparent: true,
          opacity: sec.soldOut ? 0.28 : 0.68,
        });
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.set(0, isElevatedDeck ? spec.baseY - slabHeight : 0, layout.centerZ);
        slab.userData.sectionCode = spec.code;
        scene.add(slab);
        sectionMeshes.push(slab);
        mats.push(slabMat);

        // Support pillars under elevated VIP decks
        if (isElevatedDeck) {
          const pillarMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.6 });
          for (const sideDeg of [-spec.arcDeg * 0.35, spec.arcDeg * 0.35]) {
            const [px, pz] = polarToWorld(layout.centerZ, spec.innerRadius + spec.depth * 0.5, spec.angleDeg + sideDeg);
            const pillar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.28, spec.baseY - slabHeight, 8),
              pillarMat,
            );
            pillar.position.set(px, (spec.baseY - slabHeight) / 2, pz);
            scene.add(pillar);
          }
        }

        // 3×3 interactive standing viewpoint pads
        if (spotPadInst) {
          const padColor = new THREE.Color(sec.soldOut ? "#64748b" : spec.color).lerp(
            new THREE.Color("#ffffff"),
            0.35,
          );
          for (let r = 0; r < STANDING_ROWS.length; r++) {
            for (let c = 0; c < STANDING_COLS.length; c++) {
              const [px, py, pz] = spotPosition(layout, spec, r, c);
              dummy.position.set(px, py + (isElevatedDeck ? 0.06 : 0.24), pz);
              dummy.scale.set(1, 1, 1);
              dummy.rotation.set(0, 0, 0);
              dummy.updateMatrix();
              spotPadInst.setMatrixAt(spotIdx, dummy.matrix);
              spotPadInst.setColorAt(spotIdx, padColor);
              spotRecords.push(computeViewpoint(layout, spec, r, c));
              spotBaseColors.push(padColor);
              spotIdx++;
            }
          }
        }
      }

      sectionMaterials.set(spec.code, mats);
    }

    if (legInst && cushionInst && backrestInst) {
      legInst.instanceMatrix.needsUpdate = true;
      cushionInst.instanceMatrix.needsUpdate = true;
      backrestInst.instanceMatrix.needsUpdate = true;
      if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
      if (backrestInst.instanceColor) backrestInst.instanceColor.needsUpdate = true;
      scene.add(legInst, cushionInst, backrestInst);
    }
    if (sofaBaseInst && sofaBackInst) {
      sofaBaseInst.instanceMatrix.needsUpdate = true;
      sofaBackInst.instanceMatrix.needsUpdate = true;
      if (sofaBaseInst.instanceColor) sofaBaseInst.instanceColor.needsUpdate = true;
      if (sofaBackInst.instanceColor) sofaBackInst.instanceColor.needsUpdate = true;
      scene.add(sofaBaseInst, sofaBackInst);
    }
    if (spotPadInst) {
      spotPadInst.instanceMatrix.needsUpdate = true;
      if (spotPadInst.instanceColor) spotPadInst.instanceColor.needsUpdate = true;
      scene.add(spotPadInst);
    }

    // Active viewpoint glowing beacon ring
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.64, 24),
      new THREE.MeshBasicMaterial({
        color: "#ffffff",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.visible = false;
    scene.add(beaconRing);

    // ──────────────────────────────────────────────────────────
    // RAYCASTING: CHAIRS → SOFAS → STANDING SPOTS → SECTION SLABS
    // ──────────────────────────────────────────────────────────
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const chairTargets: THREE.Object3D[] = [];
    if (backrestInst) chairTargets.push(backrestInst);
    if (cushionInst) chairTargets.push(cushionInst);
    const sofaTargets: THREE.Object3D[] = [];
    if (sofaBackInst) sofaTargets.push(sofaBackInst);
    if (sofaBaseInst) sofaTargets.push(sofaBaseInst);

    let hoveredCode: string | null = null;
    let hoveredChairIdx: number | null = null;
    let hoveredSofaIdx: number | null = null;
    let hoveredSpotIdx: number | null = null;
    let lastChairHl: number | null = null;
    let lastSofaHl: number | null = null;
    let lastSpotHl: number | null = null;
    let pointerDown = { x: 0, y: 0 };

    const setPointerRay = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    };

    interface PickResult {
      sectionCode: string | null;
      chairIdx: number | null;
      sofaIdx: number | null;
      spotIdx: number | null;
    }

    const pickAt = (clientX: number, clientY: number): PickResult => {
      setPointerRay(clientX, clientY);
      if (chairTargets.length > 0) {
        const hits = raycaster.intersectObjects(chairTargets, false);
        if (hits.length > 0 && typeof hits[0].instanceId === "number") {
          const rec = seatRecords[hits[0].instanceId];
          if (rec) return { sectionCode: rec.sectionCode, chairIdx: hits[0].instanceId, sofaIdx: null, spotIdx: null };
        }
      }
      if (sofaTargets.length > 0) {
        const hits = raycaster.intersectObjects(sofaTargets, false);
        if (hits.length > 0 && typeof hits[0].instanceId === "number") {
          const rec = sofaRecords[hits[0].instanceId];
          if (rec) return { sectionCode: rec.sectionCode, chairIdx: null, sofaIdx: hits[0].instanceId, spotIdx: null };
        }
      }
      if (spotPadInst) {
        const hits = raycaster.intersectObject(spotPadInst, false);
        if (hits.length > 0 && typeof hits[0].instanceId === "number") {
          const rec = spotRecords[hits[0].instanceId];
          if (rec) return { sectionCode: rec.sectionCode, chairIdx: null, sofaIdx: null, spotIdx: hits[0].instanceId };
        }
      }
      const secHits = raycaster.intersectObjects(sectionMeshes, false);
      if (secHits.length > 0) {
        return {
          sectionCode: (secHits[0].object.userData.sectionCode as string) ?? null,
          chairIdx: null,
          sofaIdx: null,
          spotIdx: null,
        };
      }
      return { sectionCode: null, chairIdx: null, sofaIdx: null, spotIdx: null };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = pickAt(e.clientX, e.clientY);
      hoveredCode = hit.sectionCode;
      hoveredChairIdx = hit.chairIdx;
      hoveredSofaIdx = hit.sofaIdx;
      hoveredSpotIdx = hit.spotIdx;
      renderer.domElement.style.cursor = hit.sectionCode ? "pointer" : "grab";
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDown = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) return;
      const hit = pickAt(e.clientX, e.clientY);
      if (hit.chairIdx !== null && seatRecords[hit.chairIdx]) {
        const vp = seatRecords[hit.chairIdx];
        onSelectRef.current(vp.sectionCode, vp);
      } else if (hit.sofaIdx !== null && sofaRecords[hit.sofaIdx]) {
        const vp = sofaRecords[hit.sofaIdx];
        onSelectRef.current(vp.sectionCode, vp);
      } else if (hit.spotIdx !== null && spotRecords[hit.spotIdx]) {
        const vp = spotRecords[hit.spotIdx];
        onSelectRef.current(vp.sectionCode, vp);
      } else if (hit.sectionCode) {
        onSelectRef.current(hit.sectionCode, null);
      }
    };

    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const nextW = container.clientWidth || 800;
      const nextH = container.clientHeight || 500;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };
    window.addEventListener("resize", handleResize);

    // ──────────────────────────────────────────────────────────
    // LIGHTWEIGHT 60FPS ANIMATION LOOP
    // ──────────────────────────────────────────────────────────
    const activeColor = new THREE.Color("#ffffff");
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // 1. Stage spotlights & LED breathing
      const beamSpeed = layout.stageStyle === "dj" ? 1.8 : layout.stageStyle === "rock" ? 1.3 : 0.65;
      beams.forEach((b, idx) => {
        b.rotation.z = Math.sin(t * beamSpeed + idx * 1.3) * 0.22;
      });
      if (lasers.length > 0) {
        lasers.forEach((l, idx) => {
          l.rotation.z = Math.sin(t * 2.2 + idx * 0.9) * 0.42;
          l.rotation.x = Math.PI * 0.36 + Math.cos(t * 1.5 + idx) * 0.14;
        });
      }
      mainLedMat.emissiveIntensity = 0.48 + Math.sin(t * (layout.stageStyle === "dj" ? 4.5 : 1.6)) * 0.12;

      // 2. Smooth camera glide between Overview and POV
      if (isTransitioning.current) {
        camera.position.lerp(desiredCamPos.current, 0.09);
        controls.target.lerp(desiredTarget.current, 0.09);
        camera.fov += (desiredFov.current - camera.fov) * 0.09;
        camera.updateProjectionMatrix();
        if (
          camera.position.distanceTo(desiredCamPos.current) < 0.06 &&
          controls.target.distanceTo(desiredTarget.current) < 0.06
        ) {
          isTransitioning.current = false;
        }
      }

      controls.enableZoom = !isPovMode.current;
      controls.enablePan = !isPovMode.current;

      // 4. Section glow feedback
      for (const [code, mats] of sectionMaterials.entries()) {
        const target =
          code === selectedCodeRef.current ? 0.52 : code === hoveredCode ? 0.32 : 0.14;
        for (const mat of mats) {
          mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.14;
        }
      }

      // 5. Highlight active or hovered chair / sofa / standing spot
      const vpCode = selectedViewpointCodeRef.current;

      if (cushionInst && backrestInst) {
        let target = hoveredChairIdx;
        if (vpCode) {
          const found = seatRecords.findIndex((r) => r.code === vpCode);
          if (found >= 0) target = found;
        }
        if (lastChairHl !== target) {
          if (lastChairHl !== null && seatBaseColors[lastChairHl]) {
            cushionInst.setColorAt(lastChairHl, seatBaseColors[lastChairHl]);
            backrestInst.setColorAt(lastChairHl, seatBaseColors[lastChairHl]);
          }
          if (target !== null) {
            cushionInst.setColorAt(target, activeColor);
            backrestInst.setColorAt(target, activeColor);
          }
          if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
          if (backrestInst.instanceColor) backrestInst.instanceColor.needsUpdate = true;
          lastChairHl = target;
        }
      }

      if (sofaBaseInst && sofaBackInst) {
        let target = hoveredSofaIdx;
        if (vpCode) {
          const found = sofaRecords.findIndex((r) => r.code === vpCode);
          if (found >= 0) target = found;
        }
        if (lastSofaHl !== target) {
          if (lastSofaHl !== null && sofaBaseColors[lastSofaHl]) {
            sofaBaseInst.setColorAt(lastSofaHl, sofaBaseColors[lastSofaHl]);
            sofaBackInst.setColorAt(lastSofaHl, sofaBaseColors[lastSofaHl]);
          }
          if (target !== null) {
            sofaBaseInst.setColorAt(target, activeColor);
            sofaBackInst.setColorAt(target, activeColor);
          }
          if (sofaBaseInst.instanceColor) sofaBaseInst.instanceColor.needsUpdate = true;
          if (sofaBackInst.instanceColor) sofaBackInst.instanceColor.needsUpdate = true;
          lastSofaHl = target;
        }
      }

      if (spotPadInst) {
        let target = hoveredSpotIdx;
        if (vpCode) {
          const found = spotRecords.findIndex((r) => r.code === vpCode);
          if (found >= 0) target = found;
        }
        if (lastSpotHl !== target) {
          if (lastSpotHl !== null && spotBaseColors[lastSpotHl]) {
            spotPadInst.setColorAt(lastSpotHl, spotBaseColors[lastSpotHl]);
          }
          if (target !== null) {
            spotPadInst.setColorAt(target, activeColor);
          }
          if (spotPadInst.instanceColor) spotPadInst.instanceColor.needsUpdate = true;
          lastSpotHl = target;
        }

        // Pulse beacon ring on the active standing spot
        const activeSpot = vpCode ? spotRecords.find((r) => r.code === vpCode) : null;
        if (activeSpot && !isPovMode.current) {
          beaconRing.visible = true;
          beaconRing.position.set(activeSpot.povPos[0], activeSpot.povPos[1] - 1.35, activeSpot.povPos[2]);
          const pulse = 1 + Math.sin(t * 4) * 0.14;
          beaconRing.scale.set(pulse, pulse, 1);
        } else {
          beaconRing.visible = false;
        }
      }

      // Keep camera look target aligned when returning to overview
      void stageTarget;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      controls.removeEventListener("start", handleControlStart);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [layout, sections]);

  if (webglError) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center rounded-xl bg-navy-950 p-6 text-center text-sm text-white/75">
        Perangkat atau browser kamu tidak mendukung WebGL 3D. Kamu tetap dapat memilih kategori
        tiket langsung melalui daftar tiket.
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full min-h-[360px]" />;
}
