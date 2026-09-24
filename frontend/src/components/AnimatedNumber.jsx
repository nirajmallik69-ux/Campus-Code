import { useEffect, useRef, useState } from "react";

const easeOutExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

/**
 * Animates counting up from 0 to `value` over `duration` ms when scrolled into view.
 * Handles value updates and viewport re-entry smoothly.
 */
export default function AnimatedNumber({ value, duration = 1200, formatter, replay = false }) {
  const ref = useRef(null);
  const [display, setDisplay] = useState(0);
  const isIntersecting = useRef(false);
  const animFrameId = useRef(null);
  const lastTarget = useRef(null);

  const numeric =
    typeof value === "number" && Number.isFinite(value)
      ? value
      : typeof value === "string" && /^-?\d+$/.test(value.replace(/,/g, ""))
      ? Number(value.replace(/,/g, ""))
      : null;

  useEffect(() => {
    if (numeric === null) return;

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setDisplay(numeric);
      return;
    }

    // Respect reduced motion preference
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(numeric);
      return;
    }

    const animateCount = (target) => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      if (target === 0) {
        setDisplay(0);
        return;
      }

      const start = performance.now();
      const tick = (now) => {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        setDisplay(Math.round(target * easeOutExpo(progress)));
        if (progress < 1) {
          animFrameId.current = requestAnimationFrame(tick);
        }
      };
      animFrameId.current = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          isIntersecting.current = true;
          animateCount(numeric);
        } else {
          isIntersecting.current = false;
          if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
          if (replay) {
            setDisplay(0);
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -20px 0px" }
    );

    observer.observe(node);

    // If already in view and value changed from initial (e.g. data loaded from API)
    if (isIntersecting.current && lastTarget.current !== numeric) {
      animateCount(numeric);
    }
    lastTarget.current = numeric;

    return () => {
      observer.disconnect();
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [numeric, duration, replay]);

  if (numeric === null) {
    return <span>{value ?? "—"}</span>;
  }

  return (
    <span ref={ref} className="animated-number">
      {formatter ? formatter(display) : display.toLocaleString("en-US")}
    </span>
  );
}
