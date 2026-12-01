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
    // Prevent interrupting an active transition when spamming 'T' or rapid-clicking
    if (this.activeTransition || this.isFading) {
      return;
    }

    const to = otherTheme(getTheme());
    const center = point ?? this.toggleCenter();
    const maxDist = farthestCorner(center);
    // Solid inner core radius is 0.365 of SVG size, so 3 * maxDist guarantees full viewport coverage
    const endSize = Math.ceil(maxDist * 3.0);

    const canUseViewTransition =
      typeof document.startViewTransition === "function" && !reducedMotion.matches;

    if (!canUseViewTransition) {
      this.crossFade(to);
      return;
    }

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
