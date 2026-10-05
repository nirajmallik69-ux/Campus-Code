import { useState, useEffect } from "react";
import { useNavigationSplash } from "../context/NavigationSplashContext";

/**
 * Renders a full-screen transition splash screen when triggered (e.g. clicking footer links).
 * Displays a 2-second transition with typewriter animation where the last 1/3 of the text
 * is accented in blue (--accent) per the Campus Code theme, followed by a smooth fade-out.
 */
export default function NavigationSplashOverlay() {
  const { splashState } = useNavigationSplash();
  const [displayedCount, setDisplayedCount] = useState(0);

  const text = splashState?.text || "";
  const fading = splashState?.fading || false;

  useEffect(() => {
    if (!text) {
      setDisplayedCount(0);
      return;
    }

    setDisplayedCount(0);
    const totalChars = text.length;
    if (totalChars === 0) return;

    // Typewriter timing: finish typing within ~800-900ms so the user enjoys the complete word
    const typingInterval = Math.max(35, Math.floor(750 / totalChars));

    let current = 0;
    const intervalId = setInterval(() => {
      current += 1;
      setDisplayedCount(current);
      if (current >= totalChars) {
        clearInterval(intervalId);
      }
    }, typingInterval);

    return () => clearInterval(intervalId);
  }, [text]);

  if (!splashState) return null;

  // Split text: first 2/3 regular color, last 1/3 blue accent
  const totalLength = text.length;
  // Calculate boundary for the last 1/3 (minimum 1 char if text has at least 2 chars)
  const accentCharsCount = Math.max(1, Math.round(totalLength / 3));
  const splitIndex = Math.max(0, totalLength - accentCharsCount);

  // Characters currently typed
  const currentChars = text.slice(0, displayedCount);
  const regularPart = currentChars.slice(0, splitIndex);
  const accentPart = currentChars.slice(splitIndex);

  return (
    <aside
      className={`nav-splash-overlay ${fading ? "nav-splash-fading" : ""}`}
      aria-label={`${text} Loading Screen`}
      aria-live="polite"
    >
      <div className="nav-splash-container">
        <h1 className="nav-splash-text">
          <span className="nav-splash-regular">{regularPart}</span>
          <span className="nav-splash-accent">{accentPart}</span>
          <span className="nav-splash-cursor" aria-hidden="true" />
        </h1>
      </div>
    </aside>
  );
}
