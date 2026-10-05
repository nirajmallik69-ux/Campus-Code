import { useNavigationSplash } from "../context/NavigationSplashContext";

/**
 * Renders a full-screen transition splash screen when triggered (e.g. clicking footer links).
 * Displays a 2-second transition with smooth slide-up animation where the last 1/3 of the text
 * is accented in blue (--accent) per the Campus Code theme, followed by an ease fade away transition.
 */
export default function NavigationSplashOverlay() {
  const { splashState } = useNavigationSplash();

  if (!splashState) return null;

  const text = splashState?.text || "";
  const fading = splashState?.fading || false;

  // Split text: first 2/3 regular color, last 1/3 blue accent
  const totalLength = text.length;
  const accentCharsCount = Math.max(1, Math.round(totalLength / 3));
  const splitIndex = Math.max(0, totalLength - accentCharsCount);

  const regularPart = text.slice(0, splitIndex);
  const accentPart = text.slice(splitIndex);

  return (
    <aside
      className={`nav-splash-overlay ${fading ? "nav-splash-fading" : ""}`}
      aria-label={`${text} Loading Screen`}
      aria-live="polite"
    >
      <div className="nav-splash-container">
        <h1 className={`nav-splash-text ${fading ? "nav-splash-text-fade" : "nav-splash-text-slide"}`}>
          <span className="nav-splash-regular">{regularPart}</span>
          <span className="nav-splash-accent">{accentPart}</span>
        </h1>
      </div>
    </aside>
  );
}
