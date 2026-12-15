"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  MappedVenueSection,
  SeatSelection,
  VenueCategoryLayout,
} from "@/lib/venue-3d-layouts";

interface Venue3DCanvasProps {
  layout: VenueCategoryLayout;
  sections: MappedVenueSection[];
  selectedSectionCode: string | null;
  selectedSeat: SeatSelection | null;
  onSelectSection: (sectionCode: string, seat?: SeatSelection | null) => void;
}

/** Builds a curved annular sector slab (like a real stadium bowl tier or curved standing floor). */
function createCurvedSectorGeometry(
  innerR: number,
  outerR: number,
  angleDeg: number,
  arcDeg: number,
  height: number,
): THREE.ExtrudeGeometry {
  const halfArc = ((arcDeg - 3) * Math.PI) / 360;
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

export function Venue3DCanvas({
  layout,
  sections,
  selectedSectionCode,
  selectedSeat,
  onSelectSection,
}: Venue3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  const desiredCamPos = useRef(new THREE.Vector3(...layout.overviewPos));
  const desiredTarget = useRef(new THREE.Vector3(...layout.overviewTarget));
  const desiredFov = useRef(48);
  const isTransitioning = useRef(false);
  const isPovMode = useRef(false);
  const selectedCodeRef = useRef<string | null>(selectedSectionCode);
  const selectedSeatCodeRef = useRef<string | null>(selectedSeat?.seatCode ?? null);
  const onSelectRef = useRef(onSelectSection);

  useEffect(() => {
    onSelectRef.current = onSelectSection;
  }, [onSelectSection]);

  useEffect(() => {
    selectedCodeRef.current = selectedSectionCode;
    selectedSeatCodeRef.current = selectedSeat?.seatCode ?? null;

    if (selectedSeat) {
      isPovMode.current = true;
      const eye = new THREE.Vector3(...selectedSeat.povPos);
      const look = new THREE.Vector3(...selectedSeat.povLookAt);
      const dir = look.clone().sub(eye).normalize().multiplyScalar(0.15);
      desiredCamPos.current.copy(eye);
      desiredTarget.current.copy(eye).add(dir);
      desiredFov.current = 62;
    } else {
      const active = sections.find((s) => s.spec.code === selectedSectionCode);
      if (active) {
        isPovMode.current = true;
        const eye = new THREE.Vector3(...active.povPos);
        const look = new THREE.Vector3(...active.povLookAt);
        const dir = look.clone().sub(eye).normalize().multiplyScalar(0.15);
        desiredCamPos.current.copy(eye);
        desiredTarget.current.copy(eye).add(dir);
        desiredFov.current = 62;
      } else {
        isPovMode.current = false;
        desiredCamPos.current.set(...layout.overviewPos);
        desiredTarget.current.set(...layout.overviewTarget);
        desiredFov.current = 48;
      }
    }
    isTransitioning.current = true;
  }, [selectedSectionCode, selectedSeat, sections, layout]);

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#060b19");
    scene.fog = new THREE.FogExp2("#060b19", 0.011);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 180);
    camera.position.set(...layout.overviewPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.minDistance = 0.05;
    controls.maxDistance = 48;
    controls.target.set(...layout.overviewTarget);
    controls.update();

    const handleControlStart = () => {
      isTransitioning.current = false;
    };
    controls.addEventListener("start", handleControlStart);

    // Lighting
    scene.add(new THREE.AmbientLight("#94a3b8", 0.75));
    scene.add(new THREE.HemisphereLight("#e2e8f0", "#0f172a", 0.55));

    const stageSpot = new THREE.PointLight(layout.accentColor, 42, 42);
    stageSpot.position.set(0, layout.stageHeight + 6.5, layout.stageZ + 2.5);
    scene.add(stageSpot);

    const fillLight = new THREE.DirectionalLight("#93c5fd", 0.7);
    fillLight.position.set(-14, 22, 16);
    scene.add(fillLight);

    // Arena floor & perimeter wall
    const arenaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 48),
      new THREE.MeshStandardMaterial({ color: "#0b1329", roughness: 0.92, metalness: 0.08 }),
    );
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.position.set(0, 0, layout.centerZ);
    scene.add(arenaFloor);

    const arenaWall = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 30, 14, 48, 1, true),
      new THREE.MeshStandardMaterial({ color: "#091024", roughness: 0.95, side: THREE.BackSide }),
    );
    arenaWall.position.set(0, 7, layout.centerZ);
    scene.add(arenaWall);

    // ──────────────────────────────────────────────────────────
    // CONCERT STAGE PRODUCTION
    // ──────────────────────────────────────────────────────────
    const stageGroup = new THREE.Group();
    const sz = layout.stageZ;
    const sh = layout.stageHeight;
    const sw = layout.stageWidth;
    const sd = layout.stageDepth;
    const stageTarget: [number, number, number] = [0, sh + 1.4, sz];

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(sw, sh, sd),
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.4 }),
    );
    deck.position.set(0, sh / 2, sz);
    stageGroup.add(deck);

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(sw + 0.1, 0.16, 0.16),
      new THREE.MeshStandardMaterial({
        color: layout.accentColor,
        emissive: layout.accentColor,
        emissiveIntensity: 0.9,
      }),
    );
    lip.position.set(0, sh, sz + sd / 2);
    stageGroup.add(lip);

    const mainLed = new THREE.Mesh(
      new THREE.BoxGeometry(sw * 0.72, 4.6, 0.3),
      new THREE.MeshStandardMaterial({
        color: layout.accentColor,
        emissive: layout.accentColor,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    mainLed.position.set(0, sh + 2.7, sz - sd / 2 + 0.35);
    stageGroup.add(mainLed);

    const imagGeo = new THREE.BoxGeometry(3.8, 3.2, 0.22);
    const imagMat = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#38bdf8",
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    for (const side of [-1, 1]) {
      const imag = new THREE.Mesh(imagGeo, imagMat);
      imag.position.set(side * (sw * 0.54 + 1.8), sh + 3.2, sz - sd / 2 + 1.4);
      imag.rotation.y = -side * 0.32;
      stageGroup.add(imag);
    }

    const trussMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.8, roughness: 0.25 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(sw + 4, 0.45, 0.45), trussMat);
    topBar.position.set(0, sh + 6.4, sz + 0.6);
    stageGroup.add(topBar);

    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.42, sh + 6.6, 0.42), trussMat);
      tower.position.set(side * (sw / 2 + 0.3), (sh + 6.6) / 2, sz - sd / 2 + 0.4);
      stageGroup.add(tower);

      const pa = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.8), trussMat);
      pa.position.set(side * (sw / 2 - 0.5), sh + 4.8, sz + sd / 2 - 0.3);
      stageGroup.add(pa);
    }

    const beamGeo = new THREE.ConeGeometry(2.6, 8.2, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: layout.accentColor,
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beams: THREE.Mesh[] = [];
    for (const bx of [-4.2, 0, 4.2]) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(bx, sh + 2.8, sz + 1.2);
      beam.rotation.x = 0.28;
      beam.rotation.z = -bx * 0.05;
      stageGroup.add(beam);
      beams.push(beam);
    }

    if (layout.hasRunway) {
      const runway = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, sh * 0.78, 6.2),
        new THREE.MeshStandardMaterial({
          color: "#1e293b",
          emissive: layout.accentColor,
          emissiveIntensity: 0.12,
        }),
      );
      runway.position.set(0, (sh * 0.78) / 2, sz + sd / 2 + 3.1);
      stageGroup.add(runway);
    }

    if (layout.isDjBooth) {
      const booth = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.5, 1.5),
        new THREE.MeshStandardMaterial({ color: "#0ea5e9", emissive: "#38bdf8", emissiveIntensity: 0.85 }),
      );
      booth.position.set(0, sh + 0.75, sz + 0.6);
      stageGroup.add(booth);
    }

    if (layout.hasSecondStage) {
      const second = new THREE.Mesh(
        new THREE.BoxGeometry(4.5, 1.2, 7.0),
        new THREE.MeshStandardMaterial({ color: "#1e293b", emissive: "#fb923c", emissiveIntensity: 0.25 }),
      );
      second.position.set(17.5, 0.6, 2.0);
      stageGroup.add(second);
    }

    if (layout.hasGates) {
      const gateMat = new THREE.MeshStandardMaterial({
        color: "#f5b82e",
        emissive: "#f5b82e",
        emissiveIntensity: 0.45,
      });
      for (const gx of [-6.5, 6.5]) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 0.5), gateMat);
        arch.position.set(gx, 3.4, 18.5);
        stageGroup.add(arch);
      }
    }

    scene.add(stageGroup);

    // ──────────────────────────────────────────────────────────
    // CURVED SECTIONS + CHAIR-SHAPED INDIVIDUAL 3D SEATS
    // ──────────────────────────────────────────────────────────
    const sectionMeshes: THREE.Mesh[] = [];
    const sectionMaterials = new Map<string, THREE.MeshStandardMaterial[]>();
    const seatRecords: SeatSelection[] = [];
    const seatBaseColors: THREE.Color[] = [];

    let totalSeats = 0;
    for (const sec of sections) {
      if (sec.spec.kind === "seated") {
        totalSeats += (sec.spec.seatRows ?? 5) * (sec.spec.seatsPerRow ?? 10);
      }
    }

    // 3 synchronized InstancedMeshes to form a real stadium chair (leg frame + seat cushion + angled backrest)
    const legGeo = new THREE.BoxGeometry(0.1, 0.28, 0.1);
    const legMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.4 });
    const cushionGeo = new THREE.BoxGeometry(0.46, 0.1, 0.4);
    const backrestGeo = new THREE.BoxGeometry(0.46, 0.46, 0.08);
    const chairMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.12 });

    const legInstanced = totalSeats > 0 ? new THREE.InstancedMesh(legGeo, legMat, totalSeats) : null;
    const cushionInstanced = totalSeats > 0 ? new THREE.InstancedMesh(cushionGeo, chairMat, totalSeats) : null;
    const backrestInstanced = totalSeats > 0 ? new THREE.InstancedMesh(backrestGeo, chairMat, totalSeats) : null;

    const chairParent = new THREE.Object3D();
    const localMatrix = new THREE.Matrix4();
    const worldMatrix = new THREE.Matrix4();
    const tiltQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0, 0));
    const identityQuat = new THREE.Quaternion();
    const unitScale = new THREE.Vector3(1, 1, 1);

    let seatIdx = 0;

    for (const sec of sections) {
      const { spec } = sec;
      const mats: THREE.MeshStandardMaterial[] = [];

      if (spec.kind === "seated") {
        const rows = spec.seatRows ?? 5;
        const perRow = spec.seatsPerRow ?? 10;
        const rowDepth = spec.depth / rows;

        for (let r = 0; r < rows; r++) {
          const rowLabel = String.fromCharCode(65 + r); // A, B, C, ...
          const rInner = spec.innerRadius + r * rowDepth;
          const rOuter = rInner + rowDepth + 0.04;
          const tierY = spec.baseY + (r / rows) * spec.riseY;

          const riserGeo = createCurvedSectorGeometry(rInner, rOuter, spec.angleDeg, spec.arcDeg, 0.42);
          const riserMat = new THREE.MeshStandardMaterial({
            color: "#1e293b",
            emissive: spec.color,
            emissiveIntensity: 0.12,
            roughness: 0.8,
          });
          const riser = new THREE.Mesh(riserGeo, riserMat);
          riser.position.set(0, tierY, layout.centerZ);
          riser.userData.sectionCode = spec.code;
          scene.add(riser);
          sectionMeshes.push(riser);
          mats.push(riserMat);

          if (legInstanced && cushionInstanced && backrestInstanced) {
            const usableArc = spec.arcDeg - 5;
            const startDeg = spec.angleDeg - usableArc / 2;
            const seatR = rInner + rowDepth * 0.55;
            const baseColor = new THREE.Color(sec.soldOut ? "#475569" : spec.color);

            for (let s = 0; s < perRow; s++) {
              const frac = perRow === 1 ? 0.5 : s / (perRow - 1);
              const deg = startDeg + usableArc * frac;
              const rad = (deg * Math.PI) / 180;
              const sx = Math.sin(rad) * seatR;
              const szSeat = layout.centerZ + Math.cos(rad) * seatR;
              const seatFloorY = tierY + 0.42;

              // Orient chair to face the center of the concert stage (+Z local faces stage).
              chairParent.position.set(sx, seatFloorY, szSeat);
              chairParent.lookAt(0, seatFloorY, layout.stageZ);
              chairParent.updateMatrix();

              // 1. Pedestal leg
              localMatrix.compose(new THREE.Vector3(0, 0.14, 0), identityQuat, unitScale);
              worldMatrix.multiplyMatrices(chairParent.matrix, localMatrix);
              legInstanced.setMatrixAt(seatIdx, worldMatrix);

              // 2. Seat cushion
              localMatrix.compose(new THREE.Vector3(0, 0.3, 0.04), identityQuat, unitScale);
              worldMatrix.multiplyMatrices(chairParent.matrix, localMatrix);
              cushionInstanced.setMatrixAt(seatIdx, worldMatrix);
              cushionInstanced.setColorAt(seatIdx, baseColor);

              // 3. Angled backrest (at rear -Z of chair since +Z faces stage)
              localMatrix.compose(new THREE.Vector3(0, 0.56, -0.17), tiltQuat, unitScale);
              worldMatrix.multiplyMatrices(chairParent.matrix, localMatrix);
              backrestInstanced.setMatrixAt(seatIdx, worldMatrix);
              backrestInstanced.setColorAt(seatIdx, baseColor);

              const seatNum = s + 1;
              const seatCode = `${spec.code}-${rowLabel}${String(seatNum).padStart(2, "0")}`;
              seatRecords.push({
                sectionCode: spec.code,
                rowLabel,
                seatNumber: seatNum,
                seatCode,
                povPos: [sx, seatFloorY + 1.15, szSeat],
                povLookAt: stageTarget,
              });
              seatBaseColors.push(baseColor);
              seatIdx++;
            }
          }
        }
      } else {
        const slabGeo = createCurvedSectorGeometry(
          spec.innerRadius,
          spec.innerRadius + spec.depth,
          spec.angleDeg,
          spec.arcDeg,
          spec.kind === "deck" ? 0.65 : 0.22,
        );
        const slabMat = new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 0.22,
          roughness: 0.5,
          transparent: true,
          opacity: sec.soldOut ? 0.3 : 0.78,
        });
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.set(0, spec.baseY, layout.centerZ);
        slab.userData.sectionCode = spec.code;
        scene.add(slab);
        sectionMeshes.push(slab);
        mats.push(slabMat);
      }

      sectionMaterials.set(spec.code, mats);
    }

    if (legInstanced && cushionInstanced && backrestInstanced) {
      legInstanced.instanceMatrix.needsUpdate = true;
      cushionInstanced.instanceMatrix.needsUpdate = true;
      backrestInstanced.instanceMatrix.needsUpdate = true;
      if (cushionInstanced.instanceColor) cushionInstanced.instanceColor.needsUpdate = true;
      if (backrestInstanced.instanceColor) backrestInstanced.instanceColor.needsUpdate = true;
      scene.add(legInstanced, cushionInstanced, backrestInstanced);
    }

    // Raycasting: check individual chairs FIRST, then section risers / standing zones
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const chairTargets: THREE.Object3D[] = [];
    if (backrestInstanced) chairTargets.push(backrestInstanced);
    if (cushionInstanced) chairTargets.push(cushionInstanced);

    let hoveredCode: string | null = null;
    let hoveredSeatIdx: number | null = null;
    let lastHighlightedSeatIdx: number | null = null;
    let pointerDown = { x: 0, y: 0 };

    const setPointerRay = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    };

    const pickAt = (
      clientX: number,
      clientY: number,
    ): { sectionCode: string | null; seatIdx: number | null } => {
      setPointerRay(clientX, clientY);
      if (chairTargets.length > 0) {
        const seatHits = raycaster.intersectObjects(chairTargets, false);
        if (seatHits.length > 0 && typeof seatHits[0].instanceId === "number") {
          const id = seatHits[0].instanceId;
          const rec = seatRecords[id];
          if (rec) return { sectionCode: rec.sectionCode, seatIdx: id };
        }
      }
      const secHits = raycaster.intersectObjects(sectionMeshes, false);
      if (secHits.length > 0) {
        return {
          sectionCode: (secHits[0].object.userData.sectionCode as string) ?? null,
          seatIdx: null,
        };
      }
      return { sectionCode: null, seatIdx: null };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = pickAt(e.clientX, e.clientY);
      hoveredCode = hit.sectionCode;
      hoveredSeatIdx = hit.seatIdx;
      renderer.domElement.style.cursor = hit.sectionCode ? "pointer" : "grab";
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDown = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y) > 6) return;
      const hit = pickAt(e.clientX, e.clientY);
      if (hit.seatIdx !== null && seatRecords[hit.seatIdx]) {
        const seat = seatRecords[hit.seatIdx];
        onSelectRef.current(seat.sectionCode, seat);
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

    const activeSeatColor = new THREE.Color("#ffffff");
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      beams.forEach((b, idx) => {
        b.rotation.z = Math.sin(t * 0.7 + idx * 1.4) * 0.16;
      });

      if (isTransitioning.current) {
        camera.position.lerp(desiredCamPos.current, 0.09);
        controls.target.lerp(desiredTarget.current, 0.09);
        camera.fov += (desiredFov.current - camera.fov) * 0.09;
        camera.updateProjectionMatrix();
        if (
          camera.position.distanceTo(desiredCamPos.current) < 0.08 &&
          controls.target.distanceTo(desiredTarget.current) < 0.08
        ) {
          isTransitioning.current = false;
        }
      }

      controls.enableZoom = !isPovMode.current;
      controls.enablePan = !isPovMode.current;

      for (const [code, mats] of sectionMaterials.entries()) {
        const target =
          code === selectedCodeRef.current ? 0.55 : code === hoveredCode ? 0.34 : 0.14;
        for (const mat of mats) {
          mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.14;
        }
      }

      // Highlight active or hovered individual chair cleanly
      if (cushionInstanced && backrestInstanced) {
        let targetHighlight: number | null = hoveredSeatIdx;
        if (selectedSeatCodeRef.current) {
          const foundIdx = seatRecords.findIndex(
            (r) => r.seatCode === selectedSeatCodeRef.current,
          );
          if (foundIdx >= 0) targetHighlight = foundIdx;
        }
        if (lastHighlightedSeatIdx !== targetHighlight) {
          if (lastHighlightedSeatIdx !== null && seatBaseColors[lastHighlightedSeatIdx]) {
            cushionInstanced.setColorAt(lastHighlightedSeatIdx, seatBaseColors[lastHighlightedSeatIdx]);
            backrestInstanced.setColorAt(lastHighlightedSeatIdx, seatBaseColors[lastHighlightedSeatIdx]);
          }
          if (targetHighlight !== null) {
            cushionInstanced.setColorAt(targetHighlight, activeSeatColor);
            backrestInstanced.setColorAt(targetHighlight, activeSeatColor);
          }
          if (cushionInstanced.instanceColor) cushionInstanced.instanceColor.needsUpdate = true;
          if (backrestInstanced.instanceColor) backrestInstanced.instanceColor.needsUpdate = true;
          lastHighlightedSeatIdx = targetHighlight;
        }
      }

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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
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
