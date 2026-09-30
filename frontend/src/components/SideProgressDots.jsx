import { useEffect, useState } from "react";

/**
 * SideProgressDots Component
 *
 * Fixed left-edge vertical indicator dots that highlight the current active
 * section in the viewport, scale up slightly with an accent ring, show section tooltips
 * on hover, and smooth-scroll on click. Automatically hidden on mobile/tablet viewports.
 *
 * Props:
 * - sections: Array of { id: string, label: string }
 */
export default function SideProgressDots({
  sections = [
    { id: "hero", label: "Overview" },
    { id: "numbers", label: "Campus Numbers" },
    { id: "contrast", label: "The Difference" },
    { id: "how-it-works", label: "How It Works" },
    { id: "leaderboard", label: "Leaderboard" }
  ]
}) {
  const [activeId, setActiveId] = useState(sections[0]?.id || "");

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }

    const visibleMap = new Map();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibleMap.set(entry.target.id, entry.intersectionRatio);
        });

        // Find the section with the highest visible ratio
        let maxRatio = 0;
        let currentBest = null;

        visibleMap.forEach((ratio, id) => {
          if (ratio > maxRatio) {
            maxRatio = ratio;
            currentBest = id;
          }
        });

        if (currentBest && maxRatio > 0.15) {
          setActiveId(currentBest);
        }
      },
      {
        threshold: [0.1, 0.25, 0.5, 0.75],
        rootMargin: "-10% 0px -20% 0px"
      }
    );

    sections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [sections]);

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <nav className="side-progress-nav" aria-label="Page section navigation">
      {sections.map(({ id, label }) => {
        const isActive = activeId === id;
        return (
          <button
            key={id}
            type="button"
            className={`side-progress-btn ${isActive ? "is-active" : ""}`}
            onClick={() => scrollTo(id)}
            aria-label={`Scroll to ${label}`}
            aria-current={isActive ? "true" : undefined}
          >
            <span className="side-progress-dot" />
            <span className="side-progress-tooltip">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
