import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { InkTransition } from "../lib/ink/inkTransition";
import { applyTheme, getSavedTheme } from "../lib/ink/theme";

const InkThemeContext = createContext({
  theme: "light",
  toggleTheme: () => {},
  registerToggleButton: () => {},
});

export function useInkTheme() {
  return useContext(InkThemeContext);
}

const TEXT_ENTRY =
  'input:not([type="range"]):not([type="checkbox"]):not([type="button"]), textarea, select, [contenteditable="true"]';

export default function InkThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => getSavedTheme());
  const inkRef = useRef(null);
  const toggleBtnRef = useRef(null);

  useEffect(() => {
    const initial = getSavedTheme();
    applyTheme(initial, toggleBtnRef.current);
    setTheme(initial);

    const ink = new InkTransition(toggleBtnRef.current);
    inkRef.current = ink;

    const onThemeChange = (e) => {
      if (e?.detail?.theme) setTheme(e.detail.theme);
    };
    window.addEventListener("campuscode-theme-change", onThemeChange);

    return () => {
      window.removeEventListener("campuscode-theme-change", onThemeChange);
      ink.destroy();
      inkRef.current = null;
    };
  }, []);

  // Keyboard shortcut: press 'T' to toggle theme
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target instanceof Element && target.closest(TEXT_ENTRY)) return;
      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        inkRef.current?.toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const registerToggleButton = useCallback((el) => {
    toggleBtnRef.current = el;
    inkRef.current?.setToggleButton(el);
  }, []);

  const toggleTheme = useCallback(
    (point) => {
      if (inkRef.current) {
        inkRef.current.toggle(point);
      } else {
        const next = theme === "dark" ? "light" : "dark";
        applyTheme(next, toggleBtnRef.current);
      }
    },
    [theme],
  );

  return (
    <InkThemeContext.Provider value={{ theme, toggleTheme, registerToggleButton }}>
      {children}
    </InkThemeContext.Provider>
  );
}
