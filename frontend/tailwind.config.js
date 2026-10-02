/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  corePlugins: {
    // Preserve Campus Code's 2,900+ lines of custom design tokens and element styles
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "var(--accent, #14468f)",
          hover: "var(--accent-2, #1e5bb0)",
          strong: "var(--accent-strong, #0d3568)",
        },
        surface: {
          DEFAULT: "var(--surface, #ffffff)",
          2: "var(--surface-2, #f2f4f7)",
          hover: "var(--surface-hover, #eaedf1)",
        },
        border: "var(--border, #e3e6ea)",
      },
    },
  },
  plugins: [],
};
