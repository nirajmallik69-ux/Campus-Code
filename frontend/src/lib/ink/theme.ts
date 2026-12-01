export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "campuscode_theme";
const root = document.documentElement;

export function getSavedTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "light";
}

export function getTheme(): Theme {
  return root.dataset.theme === "dark" ? "dark" : "light";
}

export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function applyTheme(theme: Theme, toggle?: HTMLButtonElement | null): void {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(theme === "dark"));
  }
  window.dispatchEvent(new CustomEvent("campuscode-theme-change", { detail: { theme } }));
}
