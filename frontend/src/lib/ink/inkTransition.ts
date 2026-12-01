import { applyTheme, getTheme, otherTheme, type Theme } from "./theme";
import { ThemeIcon } from "./themeIcon";

export interface Point {
  x: number;
  y: number;
}

const DURATION_MS = 2600;
const EASING = "cubic-bezier(0.35, 0, 0.25, 1)";
const CSS_FADE_S = 1.0;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Generates a unique, procedurally disfigured ink-blot SVG mask on every toggle
 * so the frontier shape, tendrils, and droplets are completely random each time.
 */
function generateRandomInkMask(): string {
  const cx = 500;
  const cy = 500;
  const steps = 80;

  // Randomize 5 harmonic frequencies, phases, and amplitudes for organic asymmetry
  const harmonics = [2, 3, 5, 7, 11].map((freq, i) => ({
    freq,
    phase: Math.random() * Math.PI * 2,
    amp: (i === 0 ? 48 : i === 1 ? 42 : i === 2 ? 32 : i === 3 ? 24 : 16) * (0.65 + Math.random() * 0.7),
  }));

  // Pick 3-5 random angular directions for longer ink tendrils
  const tendrilCount = 3 + Math.floor(Math.random() * 3);
  const tendrils = Array.from({ length: tendrilCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    width: 0.14 + Math.random() * 0.16,
    reach: 55 + Math.random() * 65,
  }));

  const points: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    let r = 345; // Guaranteed solid core radius >= 310

    for (const h of harmonics) {
      r += Math.sin(theta * h.freq + h.phase) * h.amp;
    }

    // Add sharp tendril spikes
    for (const t of tendrils) {
      let diff = Math.abs(theta - t.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < t.width) {
        const k = Math.cos((diff / t.width) * (Math.PI / 2));
        r += k * k * t.reach;
      }
    }

    // Micro-jitter for disfigured edges
    r += (Math.random() - 0.5) * 26;
    r = Math.max(305, Math.min(480, r));

    points.push([
      Math.round(cx + Math.cos(theta) * r),
      Math.round(cy + Math.sin(theta) * r),
    ]);
  }

  // Smooth closed quadratic curve through midpoints
  let d = "";
  for (let i = 0; i < points.length; i++) {
    const curr = points[i]!;
    const next = points[(i + 1) % points.length]!;
    const mx = Math.round((curr[0] + next[0]) / 2);
    const my = Math.round((curr[1] + next[1]) / 2);
    if (i === 0) {
      const prev = points[points.length - 1]!;
      const startX = Math.round((prev[0] + curr[0]) / 2);
      const startY = Math.round((prev[1] + curr[1]) / 2);
      d += `M${startX},${startY}`;
    }
    d += `Q${curr[0]},${curr[1]} ${mx},${my}`;
  }
  d += "Z";

  // Scatter 22 random ink droplets around the outer perimeter
  const droplets: string[] = [];
  for (let i = 0; i < 22; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 370 + Math.random() * 115;
    const dx = Math.round(cx + Math.cos(angle) * dist);
    const dy = Math.round(cy + Math.sin(angle) * dist);
    const dr = Math.round(4 + Math.random() * 14);
    droplets.push(`<circle cx='${dx}' cy='${dy}' r='${dr}'/>`);
  }

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000'>` +
    `<defs><filter id='b'><feGaussianBlur stdDeviation='3'/></filter></defs>` +
    `<g fill='#000' filter='url(#b)'>` +
    `<path d='${d}'/>` +
    `<circle cx='500' cy='500' r='310'/>` +
    droplets.join("") +
    `</g></svg>`;

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export class InkTransition {
  private toggleButton: HTMLButtonElement | null;
  private icon: ThemeIcon | null;
  private cssFadeTimer = 0;
  private activeTransition: ViewTransition | null = null;
  private isFading = false;

  constructor(toggleButton: HTMLButtonElement | null) {
    this.toggleButton = toggleButton;
    this.icon = toggleButton ? new ThemeIcon(toggleButton) : null;
    this.icon?.set(getTheme());
  }

  setToggleButton(button: HTMLButtonElement | null): void {
    this.toggleButton = button;
    this.icon?.kill();
    this.icon = button ? new ThemeIcon(button) : null;
    this.icon?.set(getTheme());
  }

  destroy(): void {
    this.icon?.kill();
    window.clearTimeout(this.cssFadeTimer);
    this.activeTransition = null;
    this.isFading = false;
  }

  toggle(point?: Point): void {
    if (this.activeTransition || this.isFading) {
      return;
    }

    const to = otherTheme(getTheme());
    const center = point ?? this.toggleCenter();
    const maxDist = farthestCorner(center);
    // Solid inner core radius is 0.31 of SVG size, so 3.35 * maxDist guarantees full coverage
    const endSize = Math.ceil(maxDist * 3.35);

    const canUseViewTransition =
      typeof document.startViewTransition === "function" && !reducedMotion.matches;

    if (!canUseViewTransition) {
      this.crossFade(to);
      return;
    }

    // Apply a fresh randomized ink-blot mask before starting the View Transition
    document.documentElement.style.setProperty("--ink-mask", generateRandomInkMask());

    const transition = document.startViewTransition(() => {
      applyTheme(to, this.toggleButton);
    });
    this.activeTransition = transition;

    this.icon?.morphTo(to, {
      duration: DURATION_MS / 1000,
      ease: "power3.out",
      timeScale: 1,
    });

    transition.ready
      .then(() => {
        const startPos = `${center.x}px ${center.y}px`;
        const endPos = `${center.x - endSize / 2}px ${center.y - endSize / 2}px`;

        document.documentElement.animate(
          [
            {
              maskSize: "0px 0px",
              webkitMaskSize: "0px 0px",
              maskPosition: startPos,
              webkitMaskPosition: startPos,
            },
            {
              maskSize: `${endSize}px ${endSize}px`,
              webkitMaskSize: `${endSize}px ${endSize}px`,
              maskPosition: endPos,
              webkitMaskPosition: endPos,
            },
          ],
          {
            duration: DURATION_MS,
            easing: EASING,
            fill: "forwards",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Theme is already applied cleanly
      });

    transition.finished.finally(() => {
      if (this.activeTransition === transition) {
        this.activeTransition = null;
      }
    });
  }

  private crossFade(to: Theme): void {
    const root = document.documentElement;
    const motion = !reducedMotion.matches;
    this.isFading = true;
    root.classList.add("theme-fade");
    root.style.setProperty("--theme-fade", `${CSS_FADE_S}s`);
    applyTheme(to, this.toggleButton);
    if (motion) {
      this.icon?.morphTo(to, { duration: CSS_FADE_S * 1.4, ease: "power2.inOut", timeScale: 1 });
    } else {
      this.icon?.set(to);
    }
    window.clearTimeout(this.cssFadeTimer);
    this.cssFadeTimer = window.setTimeout(() => {
      root.classList.remove("theme-fade");
      this.isFading = false;
    }, CSS_FADE_S * 1000 + 50);
  }

  private toggleCenter(): Point {
    const r = this.toggleButton?.getBoundingClientRect();
    if (!r) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
}

function farthestCorner(p: Point): number {
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  return (
    Math.max(
      Math.hypot(p.x, p.y),
      Math.hypot(w - p.x, p.y),
      Math.hypot(p.x, h - p.y),
      Math.hypot(w - p.x, h - p.y),
    ) + 4
  );
}
