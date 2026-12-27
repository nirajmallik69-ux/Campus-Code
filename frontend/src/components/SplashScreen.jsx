import { useLayoutEffect, useState } from "react";

// React replaces the initial HTML on its first commit. Continue the same clock.
const started = document.querySelector("#root .splash-overlay")?.dataset.started;
const remaining = () => Math.max(0, Number(started) + 450 - performance.now());

// Slice the shared 608 x 137 logo along the gaps between letters and tagline.
const edges = [0, 114, 197, 254, 307, 368, 425, 480, 535, 590, 608];
const pieces = edges.slice(1).map((right, i) =>
  `inset(0 ${100 - right / 608 * 100}% 24% ${edges[i] / 608 * 100}%)`
);
pieces.push("inset(76% 0 0 0)");

export default function SplashScreen() {
  const [visible, setVisible] = useState(started !== undefined);
  const [exiting, setExiting] = useState(false);

  useLayoutEffect(() => {
    if (!visible) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try {
      sessionStorage.setItem("campus_code_splash_shown", "true");
    } catch {}

    const delay = remaining();
    const dissolve = setTimeout(() => setExiting(true), delay);
    const finish = setTimeout(() => setVisible(false), delay + 400);
    return () => {
      clearTimeout(dissolve);
      clearTimeout(finish);
      document.body.style.overflow = overflow;
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <aside className={`splash-overlay${exiting ? " is-dissolving" : ""}`} aria-hidden="true">
      <div className="splash-logo-container">
        {pieces.map((clipPath, i) => (
          <img key={clipPath} className="splash-logo-piece" src="/campus-code-logo.png" alt=""
            style={{
              clipPath,
              "--delay": `${(i * 37) % 100}ms`,
              "--dx": `${(i % 3 - 1) * 14}px`,
              "--dy": i % 2 ? "12px" : "-12px"
            }}
          />
        ))}
      </div>
    </aside>
  );
}
