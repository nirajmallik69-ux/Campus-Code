import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "campus_code_splash_shown";

/**
 * Checks whether the splash animation should run:
 * - Only once per browser session (using sessionStorage)
 * - Skips entirely if user prefers reduced motion
 * - Supports "?splash=1" or "?splash=true" query param to easily re-trigger for testing
 */
function shouldShowSplash() {
  try {
    if (typeof window === "undefined") return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return false;
    }
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("splash") === "1" || urlParams.get("splash") === "true") {
      return true;
    }
    if (sessionStorage.getItem(STORAGE_KEY)) {
      return false;
    }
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
  const [dissolving, setDissolving] = useState(false);
  const [fading, setFading] = useState(false);

  // Generate randomized drift, blur, and stagger delays for each logo piece
  const items = useMemo(() => {
    return LOGO_ELEMENTS.map((elem) => {
      // Delay between 0.02s and 0.40s for randomized fade-out order
      const delay = (Math.random() * 0.38 + 0.02).toFixed(3);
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

    let active = true;
    let fadeTimer = null;
    let unmountTimer = null;

    // 1. Preload / decode splash images so the logo displays immediately without missing pieces
    const splashImagesPromise = Promise.all(
      LOGO_ELEMENTS.map((elem) => {
        return new Promise((resolve) => {
          const img = new Image();
          img.src = `/splash_elements/${elem.file}`;
          if (img.complete) {
            resolve();
          } else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        });
      })
    );

    // 2. Wait until window and document have finished loading
    const pageLoadPromise = new Promise((resolve) => {
      if (document.readyState === "complete") {
        resolve();
      } else {
        const onComplete = () => {
          window.removeEventListener("load", onComplete);
          resolve();
        };
        window.addEventListener("load", onComplete, { once: true });
      }
    });

    // 3. Ensure custom web fonts are rendered to prevent layout shift or FOUT
    const fontsPromise =
      typeof document !== "undefined" && document.fonts && document.fonts.ready
        ? document.fonts.ready.catch(() => {})
        : Promise.resolve();

    // 4. Minimum polished display duration (~1.3s) so fast caches don't cause a momentary flash
    const minDisplayPromise = new Promise((resolve) => setTimeout(resolve, 1300));

    // 5. Maximum safety fallback timeout (4s) so user is never blocked if a slow network asset hangs
    const safetyTimeoutPromise = new Promise((resolve) => setTimeout(resolve, 4000));

    // Wait for the page, fonts, and minimum timer, capped by safety timeout
    Promise.race([
      Promise.all([splashImagesPromise, pageLoadPromise, fontsPromise, minDisplayPromise]),
      safetyTimeoutPromise
    ]).then(() => {
      if (!active) return;

      // Ensure browser animation frame is synced with the underlying render
      requestAnimationFrame(() => {
        if (!active) return;

        // Step 1: Trigger the dissolution scatter animation
        setDissolving(true);

        // Step 2: Fade out overlay background while particles dissolve away
        fadeTimer = setTimeout(() => {
          if (!active) return;
          setFading(true);
        }, 650);

        // Step 3: Unmount splash overlay and re-enable scrolling
        unmountTimer = setTimeout(() => {
          if (!active) return;
          setMounted(false);
          document.body.style.overflow = originalOverflow;
          try {
            sessionStorage.setItem(STORAGE_KEY, "true");
          } catch {}
        }, 1100);
      });
    });

    return () => {
      active = false;
      if (fadeTimer) clearTimeout(fadeTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
      document.body.style.overflow = originalOverflow;
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <aside
      className={`splash-overlay ${dissolving ? "is-dissolving" : ""} ${fading ? "splash-fading" : ""}`}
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
