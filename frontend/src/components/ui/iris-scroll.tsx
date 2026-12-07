"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import "./iris-scroll.css";

export type IrisPhoto = { src: string; alt: string };

type Props = {
  /** The line of text. */
  text: string;
  /** Which word the circle sits in front of (0 is the first). Defaults to the last. */
  at?: number;
  /** Optional photo the circle opens onto. */
  image?: IrisPhoto;
  /** Solid background colour when no image is provided. */
  fill?: string;
  /** Shown over the opened iris once it fills the screen. */
  children?: ReactNode;
  /** How much page scroll the opening takes, in screen heights. */
  length?: number;
  /** The plain ground behind the text, and the text colour. */
  ground?: string;
  ink?: string;
  /** Font weight of the line. */
  weight?: number;
  /** Called whenever the iris arrives at or leaves the full-screen state. */
  onArrivedChange?: (arrived: boolean) => void;
  className?: string;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function IrisScroll({
  text,
  at,
  image,
  fill = "var(--amber, #d97706)",
  children,
  length = 2,
  ground = "var(--bg, #ffffff)",
  ink = "var(--text-primary, #16181d)",
  weight = 600,
  onArrivedChange,
  className = "",
}: Props) {
  const host = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement | HTMLImageElement>(null);
  const lines = useRef<(HTMLParagraphElement | null)[]>([]);
  const hint = useRef<HTMLParagraphElement>(null);
  const [arrived, setArrived] = useState(false);
  const words = text.split(" ");
  const slot = clamp(at ?? words.length - 1, 0, words.length);

  useEffect(() => {
    const el = host.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let p = 0;
    let frame = 0;
    let landed = false;
    let then = performance.now();
    let onScreen = false;
    let running = false;

    const wake = () => {
      if (running || !onScreen) return;
      running = true;
      then = performance.now();
      frame = requestAnimationFrame(tick);
    };

    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      wake();
    });
    io.observe(el);

    function tick() {
      if (!onScreen) {
        running = false;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      const b = el.getBoundingClientRect();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const target = clamp(-b.top / Math.max(1, b.height - h), 0, 1);
      p =
        reduced || Math.abs(target - p) > 0.5 || Math.abs(target - p) < 0.0001
          ? target
          : p + (target - p) * (1 - Math.exp(-dt * 7));
      const k = clamp(p / 0.88, 0, 1);

      const f = frameRef.current!.getBoundingClientRect();
      const d = dot.current!.getBoundingClientRect();
      const r0 = d.width / 2;
      const x0 = d.left - f.left + r0;
      const y0 = d.top - f.top + d.height / 2;
      const m = smooth(k);
      const x = x0 + (w / 2 - x0) * m;
      const y = y0 + (h / 2 - y0) * m;
      const rEnd = Math.hypot(w / 2, h / 2) + 2;
      const r = r0 * (rEnd / r0) ** (k * 0.75 + k * k * 0.25);
      layer.current!.style.clipPath = `circle(${r.toFixed(2)}px at ${x.toFixed(2)}px ${y.toFixed(2)}px)`;

      const img = photo.current!;
      img.style.transformOrigin = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      img.style.transform = `scale(${(1.28 - 0.28 * (k * 0.6 + m * 0.4)).toFixed(4)})`;

      lines.current[0]!.style.opacity = (1 - clamp((k - 0.3) / 0.4, 0, 1)).toFixed(3);
      lines.current[1]!.style.opacity = (1 - clamp((k - 0.2) / 0.35, 0, 1)).toFixed(3);
      hint.current!.style.opacity = (0.75 * (1 - clamp(p / 0.05, 0, 1))).toFixed(3);

      if (!landed && p > 0.93) {
        landed = true;
        setArrived(true);
        onArrivedChange?.(true);
      } else if (landed && p < 0.88) {
        landed = false;
        setArrived(false);
        onArrivedChange?.(false);
      }

      if (p === target) {
        running = false;
        return;
      }
      frame = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, [text, slot]);

  const line = (copy: number) => (
    <p
      ref={(el) => {
        lines.current[copy] = el;
      }}
      aria-hidden={copy === 1}
      className="iris-line"
      style={{ color: copy === 0 ? ink : "#ffffff" }}
    >
      <span className="iris-line-inner" style={{ fontWeight: weight }}>
        {words.map((word, i) => (
          <span key={i}>
            {i === slot && (
              <>
                <span ref={copy === 0 ? dot : undefined} aria-hidden="true" className="iris-dot" />{" "}
              </>
            )}
            <span className="iris-word-clip">
              <span className="iris-rise" style={{ animationDelay: `${0.15 + i * 0.06}s` }}>
                {word}
              </span>
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
        {slot >= words.length && (
          <>
            {" "}
            <span ref={copy === 0 ? dot : undefined} aria-hidden="true" className="iris-dot" />
          </>
        )}
      </span>
    </p>
  );

  return (
    <section
      ref={host}
      className={`iris-section ${className}`}
      style={{ height: `${(length + 1) * 100}svh`, background: ground }}
    >
      <div ref={frameRef} className="iris-frame">
        {line(0)}
        <div
          ref={layer}
          className="iris-open"
          style={{ clipPath: "circle(0px at 50% 50%)" }}
        >
          {image ? (
            <img
              ref={photo as RefObject<HTMLImageElement>}
              src={image.src}
              alt={image.alt}
              className="iris-photo"
            />
          ) : (
            <div
              ref={photo as RefObject<HTMLDivElement>}
              className="iris-photo"
              style={{ background: fill }}
            />
          )}
          {line(1)}
        </div>
        <p ref={hint} aria-hidden="true" className="iris-hint" style={{ color: ink }}>
          Scroll
        </p>
        <div data-arrived={arrived} className="iris-outro">
          {children}
        </div>
      </div>
    </section>
  );
}

export default IrisScroll;
