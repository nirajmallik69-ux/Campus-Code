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

// Visual definition of each logo element cropped from the brand mark
// Normalized on the native 608 x 137 canvas coordinates:
// Note: "Ca" is kept as one unified element because their stylized typographic curves overlap and connect.
const LOGO_ELEMENTS = [
  { id: "ca", file: "l_0_ca.png", left: 10, top: 2, width: 101, height: 78, label: "Ca" },
  { id: "m", file: "l_2_m.png", left: 117, top: 26, width: 77, height: 53, label: "m" },
  { id: "p", file: "l_3_p.png", left: 200, top: 27, width: 53, height: 68, label: "p" },
  { id: "u", file: "l_4_u.png", left: 255, top: 28, width: 50, height: 52, label: "u" },
  { id: "s", file: "l_5_s.png", left: 309, top: 27, width: 46, height: 53, label: "s" },
  { id: "c2", file: "l_6_c.png", left: 382, top: 28, width: 41, height: 50, label: "c" },
  { id: "o", file: "l_7_o.png", left: 428, top: 28, width: 50, height: 50, label: "o" },
  { id: "d", file: "l_8_d.png", left: 482, top: 12, width: 50, height: 66, label: "d" },
  { id: "e", file: "l_9_e.png", left: 538, top: 28, width: 49, height: 50, label: "e" },
  { id: "dot", file: "l_10_dot.png", left: 592, top: 64, width: 12, height: 12, label: "." },
  { id: "tagline", file: "l_11_tagline.png", left: 204, top: 119, width: 199, height: 11, label: "Tagline" }
];

export default function SplashScreen() {
  const [mounted, setMounted] = useState(() => shouldShowSplash());
  const [fading, setFading] = useState(false);

  // Generate randomized drift, blur, and stagger delays for each logo piece
  const items = useMemo(() => {
    return LOGO_ELEMENTS.map((elem) => {
      // Delay between 0.05s and 0.95s for randomized fade-out order
      const delay = (Math.random() * 0.9 + 0.05).toFixed(3);
      // Slight drift in any direction (-22px to +22px)
      const dx = (Math.random() * 44 - 22).toFixed(1);
      const dy = (Math.random() * 44 - 22).toFixed(1);
      // Soft blur (4px to 8px)
      const blur = (Math.random() * 4 + 4).toFixed(1);

      return {
        ...elem,
        delay,
        dx,
        dy,
        blur
      };
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;

    // Lock background scrolling while splash overlay is visible
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Begin overlay fade-out as logo pieces dissolve around 1.6s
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
      aria-label="Campus Code Logo Intro"
      aria-hidden={fading ? "true" : "false"}
    >
      <div className="splash-logo-container" aria-label="Campus Code">
        {items.map((item) => (
          <img
            key={item.id}
            src={`/splash_elements/${item.file}`}
            alt={item.label}
            className="splash-logo-piece"
            style={{
              left: `${(item.left / 608) * 100}%`,
              top: `${(item.top / 137) * 100}%`,
              width: `${(item.width / 608) * 100}%`,
              height: `${(item.height / 137) * 100}%`,
              "--delay": `${item.delay}s`,
              "--dx": `${item.dx}px`,
              "--dy": `${item.dy}px`,
              "--blur": `${item.blur}px`
            }}
          />
        ))}
      </div>
    </aside>
  );
}
