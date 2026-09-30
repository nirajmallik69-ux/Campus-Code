import { useEffect, useRef, useState } from "react";

/**
 * SectionFade Component
 *
 * Provides subtle opacity transitions (from 0.88 to 1.0) as sections scroll
 * into and through the viewport, avoiding jarring visual jumps without causing layout shifts.
 *
 * Props:
 * - as: HTML wrapper element (default: "section")
 * - threshold: IntersectionObserver threshold (default: 0.1)
 */
export default function SectionFade({
  children,
  as: Component = "section",
  threshold = 0.1,
  className = "",
  style = {},
  ...props
}) {
  const ref = useRef(null);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsActive(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setIsActive(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsActive(entry.isIntersecting);
      },
      { threshold, rootMargin: "0px 0px -20px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return (
    <Component
      ref={ref}
      className={`section-fade ${isActive ? "is-active" : ""} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </Component>
  );
}
