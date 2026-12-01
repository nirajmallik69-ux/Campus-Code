import { useInkTheme } from "./InkThemeProvider";

export default function ThemeToggle() {
  const { theme, toggleTheme, registerToggleButton } = useInkTheme();
  const isDark = theme === "dark";

  const handleClick = (e) => {
    const point = e.detail === 0 ? undefined : { x: e.clientX, y: e.clientY };
    toggleTheme(point);
  };

  return (
    <button
      ref={registerToggleButton}
      type="button"
      className="theme-toggle"
      data-ink-live=""
      onClick={handleClick}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Switch to light mode (T)" : "Switch to dark mode (T)"}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path
          className="theme-toggle__body"
          d="M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z"
          fill="currentColor"
          stroke="none"
        />
        <g className="theme-toggle__rays">
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="19.07" y1="4.93" x2="17.66" y2="6.34" />
          <line x1="22" y1="12" x2="20" y2="12" />
          <line x1="19.07" y1="19.07" x2="17.66" y2="17.66" />
          <line x1="12" y1="22" x2="12" y2="20" />
          <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
        </g>
      </svg>
    </button>
  );
}
