/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: "var(--accent)",
          2: "var(--accent-2)",
          strong: "var(--accent-strong)",
        },
        surface: {
          DEFAULT: "var(--surface)",
          2: "var(--surface-2)",
          hover: "var(--surface-hover)",
        },
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        brand: {
          gold: "var(--gold)",
          silver: "var(--silver)",
          bronze: "var(--bronze)",
          amber: "var(--amber)",
          crimson: "var(--crimson)",
        },
      },
      fontFamily: {
        body: "var(--font-body)",
        display: "var(--font-display)",
        mono: "var(--font-mono)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
      },
    },
  },
  plugins: [],
};
