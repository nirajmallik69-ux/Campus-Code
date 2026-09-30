import React, { useEffect, useRef, useState, Children, isValidElement, cloneElement } from "react";

/**
 * StaggerGrid Component
 *
 * Wraps child elements (cards, stat items, preview rows) and animates them
 * into view with a staggered slide-up and fade when the container scrolls into view.
 *
 * Props:
 * - as: Container HTML element (default: "div")
 * - staggerMs: delay between items in milliseconds (default: 80ms)
 * - threshold: IntersectionObserver threshold (default: 0.15)
 */
export function StaggerGrid({
  children,
  as: Component = "div",
  staggerMs = 80,
  threshold = 0.15,
  className = "",
  style = {},
  ...props
}) {
  const ref = useRef(null);
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsRevealed(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setIsRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  // Automatically attach --stagger-i and .stagger-item to direct children if they are valid elements
  const childrenWithStagger = Children.map(children, (child, index) => {
    if (!isValidElement(child)) return child;

    const existingClass = child.props.className || "";
    const existingStyle = child.props.style || {};

    return cloneElement(child, {
      className: `${existingClass} stagger-item`.trim(),
      style: {
        ...existingStyle,
        "--stagger-i": index,
        "--stagger-delay-step": `${staggerMs}ms`
      }
    });
  });

  return (
    <Component
      ref={ref}
      className={`stagger-grid ${isRevealed ? "is-revealed" : ""} ${className}`}
      style={style}
      {...props}
    >
      {childrenWithStagger}
    </Component>
  );
}

/**
 * StaggerItem Component
 * Explicit wrapper for individual elements in custom layout hierarchies.
 */
export function StaggerItem({
  children,
  index = 0,
  as: Component = "div",
  className = "",
  style = {},
  ...props
}) {
  return (
    <Component
      className={`stagger-item ${className}`}
      style={{
        ...style,
        "--stagger-i": index
      }}
      {...props}
    >
      {children}
    </Component>
  );
}

export default StaggerGrid;
