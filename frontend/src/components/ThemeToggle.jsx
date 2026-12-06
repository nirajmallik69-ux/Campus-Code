import { useRef } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { useInkTheme } from "./InkThemeProvider";
import Switch from "./ui/sky-toggle";

export default function ThemeToggle() {
  const { theme, toggleTheme, registerToggleButton } = useInkTheme();
  const isDark = theme === "dark";
  const lastPointRef = useRef(undefined);

  const handlePointerDown = (e) => {
    lastPointRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleDesktopChange = () => {
    const point = lastPointRef.current;
    lastPointRef.current = undefined;
    toggleTheme(point);
  };

  const handleMobileClick = (e) => {
    const point = e.detail === 0 ? undefined : { x: e.clientX, y: e.clientY };
    toggleTheme(point);
  };

  return (
    <>
      <Switch
        ref={registerToggleButton}
        className="theme-toggle-desktop"
        checked={isDark}
        onPointerDown={handlePointerDown}
        onChange={handleDesktopChange}
        size="10px"
        ariaLabel={isDark ? "Switch to light theme" : "Switch to dark theme"}
        title={isDark ? "Switch to light mode (T)" : "Switch to dark mode (T)"}
      />
      <button
        type="button"
        className="theme-toggle-mobile"
        data-ink-live=""
        onClick={handleMobileClick}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        aria-pressed={isDark}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </>
  );
}
