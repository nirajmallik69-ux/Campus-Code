import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "campus_code_splash_shown";

/**
 * Checks whether the splash animation should run:
 * - Only once per browser session (using sessionStorage)
 * - Skips entirely if user prefers reduced motion
 */
function shouldShowSplash() {
  try {
    if (typeof window === "undefined") return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return false;
    }
    if (sessionStorage.getItem(STORAGE_KEY)) {
      return false;
    }
    sessionStorage.setItem(STORAGE_KEY, "true");
    return true;
  } catch {
    return false;
  }
}

export default function SplashScreen() {
  const [mounted, setMounted] = useState(() => shouldShowSplash());
  const [fading, setFading] = useState(false);

  // Generate randomized drift, blur, and stagger delays for each letter
  const letters = useMemo(() => {
    const text = "Campus-Code";
    return text.split("").map((char, index) => {
      // Delay between 0s and 1.0s for randomized fade-out order over a 2-second sequence
      const delay = (Math.random() * 1.0).toFixed(3);
      // Slight drift up, down, or sideways (-18px to +18px)
      const dx = (Math.random() * 36 - 18).toFixed(1);
      const dy = (Math.random() * 36 - 18).toFixed(1);
      // Soft blur (4px to 8px)
      const blur = (Math.random() * 4 + 4).toFixed(1);

      return {
        char,
        delay,
        dx,
        dy,
        blur,
        isAccent: index >= 6 // "-Code" uses brand accent color
      };
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;

    // Lock background scrolling while splash overlay is visible
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Begin overlay fade-out as letters finish fading out around 1.6s
    const fadeTimer = setTimeout(() => {
      setFading(true);
    }, 1600);

    // Completely remove the overlay from the DOM after 2 seconds
    const unmountTimer = setTimeout(() => {
      setMounted(false);
      document.body.style.overflow = originalOverflow;
    }, 2000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(unmountTimer);
      document.body.style.overflow = originalOverflow;
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <aside
      className={`splash-overlay ${fading ? "splash-fading" : ""}`}
      aria-label="Campus-Code Intro"
      aria-hidden={fading ? "true" : "false"}
    >
      <div className="splash-content" aria-label="Campus-Code">
        {letters.map((item, index) => (
          <span
            key={index}
            className={`splash-letter ${item.isAccent ? "splash-letter-accent" : ""}`}
            style={{
              "--delay": `${item.delay}s`,
              "--dx": `${item.dx}px`,
              "--dy": `${item.dy}px`,
              "--blur": `${item.blur}px`
            }}
          >
            {item.char}
          </span>
        ))}
      </div>
    </aside>
  );
}
