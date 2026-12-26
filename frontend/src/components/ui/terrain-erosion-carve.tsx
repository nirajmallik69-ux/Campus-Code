"use client";

import { useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// Deterministic 2-octave value noise — pure math, zero dependencies
// ---------------------------------------------------------------------------
function hash2(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function noise2(x: number, y: number) {
  return 0.65 * vnoise(x, y) + 0.35 * vnoise(x * 2.1 + 19.7, y * 2.1 + 7.3);
}

export interface TerrainErosionCarveProps {
  // Resolution per axis (default 96)
  gridSize?: number;
  // Elevation gap between isolines (default 0.075)
  contourStep?: number;
  // Whether this operates as a fixed full-screen background across the site
  fullScreen?: boolean;
  // Optional class name
  className?: string;
  // Accessible name
  "aria-label"?: string;
}

export function TerrainErosionCarve({
  gridSize = 96,
  contourStep = 0.075,
  fullScreen = true,
  className = "",
  "aria-label": ariaLabel = "Topographic terrain map simulation",
}: TerrainErosionCarveProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const N = Math.max(16, Math.floor(gridSize));
    const NN = N * N;
    const base = new Float32Array(NN);
    const field = new Float32Array(NN); // base + ambient drift

    // ~3.2 noise features across viewport
    const freq = 3.2 / (N - 1);
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        base[gy * N + gx] = noise2(gx * freq + 11.8, gy * freq + 5.2);
      }
    }

    // Ambient subtle drift phase map (living breathing contours at rest)
    const driftFreq = 0.85 / (N - 1);
    const driftPhase = new Float32Array(NN);
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        driftPhase[gy * N + gx] =
          noise2(gx * driftFreq + 41.3, gy * driftFreq + 27.6) * Math.PI * 2;
      }
    }
    const ambientAmp = contourStep * 0.38;
    const driftSpeed = (Math.PI * 2) / 12; // ~12s cycle

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let cellW = w / (N - 1);
    let cellH = h / (N - 1);

    const resize = () => {
      if (fullScreen) {
        w = window.innerWidth;
        h = window.innerHeight;
      } else {
        const rect = root.getBoundingClientRect();
        w = Math.max(10, rect.width);
        h = Math.max(10, rect.height);
      }
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      cellW = w / (N - 1);
      cellH = h / (N - 1);
    };

    resize();

    // Hot-path state
    let raf = 0;
    let last = 0;
    let elapsed = 0;
    let visible = !document.hidden;

    // Ambient floating sediment particles
    const P = reduced ? 0 : 36;
    const partX = new Float32Array(P);
    const partY = new Float32Array(P);
    const partAge = new Float32Array(P);
    const partLife = new Float32Array(P);

    const spawnParticle = (i: number) => {
      partX[i] = Math.random() * w;
      partY[i] = Math.random() * h;
      partAge[i] = 0;
      partLife[i] = 4 + Math.random() * 5;
    };
    for (let i = 0; i < P; i++) spawnParticle(i);

    const updateParticles = (dt: number) => {
      for (let i = 0; i < P; i++) {
        const gx = Math.min(N - 2, Math.max(1, Math.round(partX[i]! / cellW)));
        const gy = Math.min(N - 2, Math.max(1, Math.round(partY[i]! / cellH)));
        const row = gy * N;
        const dHdx = (base[row + gx + 1]! - base[row + gx - 1]!) / (2 * cellW);
        const dHdy = (base[row + N + gx]! - base[row - N + gx]!) / (2 * cellH);
        let vx = -dHdx * 2800;
        let vy = -dHdy * 2800;
        const sp = Math.hypot(vx, vy);
        if (sp > 24) {
          vx = (vx / sp) * 24;
          vy = (vy / sp) * 24;
        } else if (sp < 3) {
          const a =
            noise2(partX[i]! * 0.008, partY[i]! * 0.008 + elapsed * 0.12) *
            Math.PI *
            2;
          vx = Math.cos(a) * 5;
          vy = Math.sin(a) * 5;
        }
        partX[i]! += vx * dt;
        partY[i]! += vy * dt;
        partAge[i]! += dt;
        if (
          partAge[i]! > partLife[i]! ||
          partX[i]! < 0 ||
          partX[i]! > w ||
          partY[i]! < 0 ||
          partY[i]! > h
        ) {
          spawnParticle(i);
        }
      }
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let minH = Infinity;
      let maxH = -Infinity;
      for (let i = 0; i < NN; i++) {
        const v =
          base[i]! +
          ambientAmp * Math.sin(driftPhase[i]! - elapsed * driftSpeed);
        field[i] = v;
        if (v < minH) minH = v;
        if (v > maxH) maxH = v;
      }

      // Marching squares isoline extraction
      const minor = new Path2D();
      const major = new Path2D();
      const kMin = Math.ceil(minH / contourStep);
      const kMax = Math.floor(maxH / contourStep);

      for (let k = kMin; k <= kMax; k++) {
        const t = k * contourStep;
        const path = k % 5 === 0 ? major : minor;

        for (let gy = 0; gy < N - 1; gy++) {
          const rowA = gy * N;
          const rowB = rowA + N;
          const y0 = gy * cellH;
          const y1 = y0 + cellH;

          for (let gx = 0; gx < N - 1; gx++) {
            const a = field[rowA + gx]!;
            const b = field[rowA + gx + 1]!;
            const c = field[rowB + gx + 1]!;
            const d = field[rowB + gx]!;

            const code =
              (a > t ? 8 : 0) | (b > t ? 4 : 0) | (c > t ? 2 : 0) | (d > t ? 1 : 0);
            if (code === 0 || code === 15) continue;

            const x0 = gx * cellW;
            const x1 = x0 + cellW;

            const topX = () => x0 + (cellW * (t - a)) / (b - a);
            const rightY = () => y0 + (cellH * (t - b)) / (c - b);
            const botX = () => x0 + (cellW * (t - d)) / (c - d);
            const leftY = () => y0 + (cellH * (t - a)) / (d - a);

            switch (code) {
              case 1:
              case 14:
                path.moveTo(x0, leftY());
                path.lineTo(botX(), y1);
                break;
              case 2:
              case 13:
                path.moveTo(botX(), y1);
                path.lineTo(x1, rightY());
                break;
              case 3:
              case 12:
                path.moveTo(x0, leftY());
                path.lineTo(x1, rightY());
                break;
              case 4:
              case 11:
                path.moveTo(topX(), y0);
                path.lineTo(x1, rightY());
                break;
              case 5:
                path.moveTo(topX(), y0);
                path.lineTo(x1, rightY());
                path.moveTo(x0, leftY());
                path.lineTo(botX(), y1);
                break;
              case 6:
              case 9:
                path.moveTo(topX(), y0);
                path.lineTo(botX(), y1);
                break;
              case 7:
              case 8:
                path.moveTo(topX(), y0);
                path.lineTo(x0, leftY());
                break;
              case 10:
                path.moveTo(topX(), y0);
                path.lineTo(x0, leftY());
                path.moveTo(botX(), y1);
                path.lineTo(x1, rightY());
                break;
            }
          }
        }
      }

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Minor isolines — subtle topographic elegance
      ctx.strokeStyle = "rgba(20, 70, 143, 0.085)";
      ctx.lineWidth = 0.85;
      ctx.stroke(minor);

      // Major isolines (every 5th line) — Campus Code deep navy accent
      ctx.strokeStyle = "rgba(20, 70, 143, 0.22)";
      ctx.lineWidth = 1.35;
      ctx.stroke(major);

      // Ambient sediment specks
      if (P > 0) {
        ctx.fillStyle = "rgba(20, 70, 143, 0.4)";
        for (let i = 0; i < P; i++) {
          const life = partLife[i]!;
          const age = partAge[i]!;
          const fadeIn = Math.min(1, age / 0.8);
          const fadeOut = Math.min(1, (life - age) / 0.8);
          const alpha = Math.max(0, Math.min(fadeIn, fadeOut)) * 0.45;
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(partX[i]!, partY[i]!, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    const loop = (now: number) => {
      // Limit decorative redraws without slowing down the simulation.
      if (last && now - last < 1000 / 30 - 1) {
        raf = requestAnimationFrame(loop);
        return;
      }
      const dt = last === 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      updateParticles(dt);
      draw();

      if (visible) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = 0;
        last = 0;
      }
    };

    const wake = () => {
      if (reduced || !visible) return;
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    window.addEventListener("resize", resize);

    const onVisibilityChange = () => {
      if (document.hidden) {
        visible = false;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
          last = 0;
        }
      } else {
        visible = true;
        wake();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (reduced) {
      draw();
    } else {
      wake();
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [gridSize, contourStep, fullScreen]);

  if (fullScreen) {
    return (
      <div
        ref={rootRef}
        role="img"
        aria-label={ariaLabel}
        aria-hidden="true"
        className={`pointer-events-none select-none fixed inset-0 overflow-hidden ${className}`}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          zIndex: 0,
          pointerEvents: "none",
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={ariaLabel}
      className={`relative w-full overflow-hidden select-none ${className}`}
      style={{ touchAction: "none" }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full block"
      />
    </div>
  );
}

export { TerrainErosionCarve as ErosionTrail };
export default TerrainErosionCarve;
