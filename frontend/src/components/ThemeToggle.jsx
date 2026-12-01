import { useRef } from "react";
import { useInkTheme } from "./InkThemeProvider";
import Switch from "./ui/sky-toggle";

export default function ThemeToggle() {
  const { theme, toggleTheme, registerToggleButton } = useInkTheme();
  const isDark = theme === "dark";
  const lastPointRef = useRef(undefined);

  const handlePointerDown = (e) => {
    lastPointRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleChange = () => {
    const point = lastPointRef.current;
    lastPointRef.current = undefined;
    toggleTheme(point);
  };

  return (
    <Switch
      ref={registerToggleButton}
      checked={isDark}
      onPointerDown={handlePointerDown}
      onChange={handleChange}
      size="12px"
      ariaLabel={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light mode (T)" : "Switch to dark mode (T)"}
    />
  );
}
