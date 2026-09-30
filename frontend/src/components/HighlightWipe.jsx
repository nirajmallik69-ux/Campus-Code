import { useEffect, useRef, useState } from "react";

/**
 * Scroll-linked Highlight Wipe Component
 *
 * Sweeps an accent-colored highlight across text from left-to-right when
 * it enters the viewport using background-size or scaleX (zero layout shifts).
 *
 * Props:
 * - variant: "marker" (subtle highlighter behind text) or "bar" (accent underline below text)
 * - as: HTML wrapper element (default: "span")
 * - delay: transition delay in ms
 * - threshold: IntersectionObserver threshold (default: 0.2)
 */
export default function HighlightWipe({
  children,
  variant = "marker", // "marker" | "bar"
  as: Component = "span",
  delay = 100,
  threshold = 0.2,
  className = "",
  style = {},
  ...props
}) {
  const ref = useRef(null);
  const [isWiped, setIsWiped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsWiped(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setIsWiped(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsWiped(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -30px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  const variantClass = variant === "bar" ? "highlight-wipe-bar" : "highlight-wipe-marker";

  return (
    <Component
      ref={ref}
      className={`${variantClass} ${isWiped ? "is-wiped" : ""} ${className}`}
      style={{
        ...style,
        ...(delay ? { transitionDelay: `${delay}ms` } : {})
      }}
      {...props}
    >
      {children}
    </Component>
  );
}
