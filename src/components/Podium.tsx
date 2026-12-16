"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Three from "three";

export interface PodiumEntry {
  rank: number;
  name: string;
  cumulative: number;
}

const METAL: Record<number, number> = { 1: 0xe0b23c, 2: 0xc3cad6, 3: 0xc98a5a };
const PODIUM_X: Record<number, number> = { 1: 0, 2: -1.68, 3: 1.68 };
const PODIUM_H: Record<number, number> = { 1: 1.7, 2: 1.15, 3: 0.8 };
const TROPHY_SCALE: Record<number, number> = { 1: 1, 2: 0.88, 3: 0.82 };
const LABEL_BADGE: Record<number, string> = {
  1: "bg-[#FBF3DC] text-[#8A6A12]",
  2: "bg-[#EEF1F5] text-[#475569]",
  3: "bg-[#FBEEE4] text-[#9A5A2E]",
};

export default function Podium({ entries }: { entries: PodiumEntry[] }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef(new Map<number, HTMLDivElement>());
  const top3 = useMemo(() => entries.slice(0, 3), [entries]);
  const key = top3.map((e) => `${e.rank}:${e.name}:${e.cumulative}`).join("|");

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      const THREE = await import("three");
      const host = hostRef.current;
      if (!host || disposed) return;
      const stage: HTMLDivElement = host;

      const width = stage.clientWidth || 640;
      const height = stage.clientHeight || 320;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      stage.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 80);

      // Kamera mundur bila layar sempit/lebar agar ketiga podium selalu masuk frame.
      function frame(w: number, h: number) {
        const aspect = w / h;
        const vFov = (camera.fov * Math.PI) / 180;
        const distH = 4.6 / (2 * Math.tan(vFov / 2));
        const distW = 5.9 / (2 * Math.tan(vFov / 2) * aspect);
        const dist = Math.max(distH, distW);
        camera.aspect = aspect;
        camera.position.set(0, 2.45, dist);
        camera.lookAt(0, 1.32, 0);
        camera.updateProjectionMatrix();
      }
      frame(width, height);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xdbe4f2, 2));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
      keyLight.position.set(4, 7, 6);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
      fillLight.position.set(-5, 3, 3);
      scene.add(fillLight);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(x: T): T => {
        disposables.push(x);
        return x;
      };
      const navy = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.2, roughness: 0.55 }));
      const blockMat = track(new THREE.MeshStandardMaterial({ color: 0xeef2f7, metalness: 0.05, roughness: 0.9 }));
      const shadowMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.07 }));

      // Bayangan lembut elips di lantai supaya podium tidak terkesan melayang.
      const floorShadow = new THREE.Mesh(track(new THREE.CircleGeometry(2.6, 48)), shadowMat);
      floorShadow.rotation.x = -Math.PI / 2;
      floorShadow.position.y = 0.001;
      floorShadow.scale.set(1, 0.5, 1);
      scene.add(floorShadow);

      const spin: { group: Three.Group; speed: number }[] = [];

      function makeTrophy(metalColor: number, scale: number): Three.Group {
        const g = new THREE.Group();
        const metal = track(
          new THREE.MeshStandardMaterial({ color: metalColor, metalness: 0.65, roughness: 0.3 })
        );

        const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 28)), navy);
        base.position.y = 0.05;
        g.add(base);

        const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.11, 0.09, 28)), metal);
        neck.position.y = 0.145;
        g.add(neck);

        const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.055, 0.24, 20)), metal);
        stem.position.y = 0.31;
        g.add(stem);

        const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.09, 0.44, 32)), metal);
        cup.position.y = 0.65;
        g.add(cup);

        const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.26, 0.024, 10, 32)), metal);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.87;
        g.add(rim);

        for (const side of [-1, 1]) {
          const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.13, 0.022, 8, 20, Math.PI)), metal);
          handle.rotation.z = side === 1 ? -Math.PI / 2 : Math.PI / 2;
          handle.position.set(side * 0.31, 0.68, 0);
          g.add(handle);
        }

        g.scale.setScalar(scale);
        return g;
      }

      const anchors: { rank: number; point: Three.Vector3 }[] = [];

      for (const e of top3) {
        const h = PODIUM_H[e.rank] ?? 0.8;
        const x = PODIUM_X[e.rank] ?? 0;

        const block = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, h, 1.3)), blockMat);
        block.position.set(x, h / 2, 0);
        scene.add(block);

        const capMat = track(
          new THREE.MeshStandardMaterial({
            color: METAL[e.rank] ?? 0xcbd5e1,
            metalness: 0.45,
            roughness: 0.35,
          })
        );
        const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.09, 1.3)), capMat);
        cap.position.set(x, h + 0.045, 0);
        scene.add(cap);

        const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.16, 0.02)), navy);
        strip.position.set(x, h * 0.52, 0.66);
        scene.add(strip);

        const trophy = makeTrophy(METAL[e.rank] ?? 0xcbd5e1, TROPHY_SCALE[e.rank] ?? 0.8);
        trophy.position.set(x, h + 0.09, 0);
        scene.add(trophy);
        spin.push({ group: trophy, speed: e.rank === 1 ? 0.55 : 0.35 });

        // Titik jangkar label: muka depan alas podium.
        anchors.push({ rank: e.rank, point: new THREE.Vector3(x, -0.02, 0.8) });
      }

      // Label HTML diletakkan tepat di bawah tiap podium memakai proyeksi kamera.
      const projected = new THREE.Vector3();
      function placeLabels() {
        const w = stage.clientWidth || width;
        const h2 = stage.clientHeight || height;
        for (const a of anchors) {
          const el = labelRefs.current.get(a.rank);
          if (!el) continue;
          projected.copy(a.point).project(camera);
          const px = (projected.x * 0.5 + 0.5) * w;
          const py = (-projected.y * 0.5 + 0.5) * h2;
          const elW = el.offsetWidth || 90;
          const elH = el.offsetHeight || 52;
          const clampedX = Math.max(elW / 2 + 6, Math.min(w - elW / 2 - 6, px));
          const clampedY = Math.max(0, Math.min(h2 - elH - 8, py + 8));
          el.style.transform = `translate3d(${Math.round(clampedX - elW / 2)}px, ${Math.round(clampedY)}px, 0)`;
        }
      }

      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      let timer: Three.Timer | null = null;
      if (!reduceMotion) {
        timer = new THREE.Timer();
        timer.connect(document);
        renderer.setAnimationLoop(() => {
          timer?.update();
          const dt = Math.min(timer?.getDelta() ?? 0, 0.1);
          for (const s of spin) s.group.rotation.y += dt * s.speed;
          renderer.render(scene, camera);
        });
      } else {
        renderer.render(scene, camera);
      }

      const resize = () => {
        const w = stage.clientWidth || width;
        const h2 = stage.clientHeight || height;
        renderer.setSize(w, h2);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        frame(w, h2);
        if (reduceMotion) renderer.render(scene, camera);
        placeLabels();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(stage);
      placeLabels();

      cleanup = () => {
        ro.disconnect();
        timer?.dispose();
        renderer.setAnimationLoop(null);
        for (const d of disposables) d.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (top3.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3">
        <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Podium</span>
        <span className="text-[11px] text-muted-foreground">3 peringkat teratas</span>
      </div>
      <div className="relative">
        <div
          ref={hostRef}
          className="h-[250px] w-full sm:h-[360px]"
          role="img"
          aria-label={`Podium: ${top3.map((e) => `#${e.rank} ${e.name} (${e.cumulative})`).join(", ")}`}
        />
        {top3.map((e) => (
          <div
            key={e.rank}
            ref={(el) => {
              if (el) labelRefs.current.set(e.rank, el);
              else labelRefs.current.delete(e.rank);
            }}
            className="pointer-events-none absolute top-0 left-0 flex w-[84px] flex-col items-center gap-0.5 rounded-lg border border-border bg-card/95 px-1.5 py-1.5 text-center shadow-xs sm:w-[108px] sm:rounded-xl sm:px-2"
          >
            <span className={`num rounded-full px-1.5 py-0.5 text-[9px] font-semibold sm:px-2 sm:text-[10px] ${LABEL_BADGE[e.rank] ?? ""}`}>
              #{e.rank}
            </span>
            <span className="line-clamp-1 text-[10px] leading-tight font-semibold text-foreground sm:text-[11px]">{e.name}</span>
            <span className="num text-xs leading-tight font-bold text-primary sm:text-sm">{e.cumulative}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
