import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        base: {
          950: "#05070d",
          900: "#0a0e1a",
          850: "#0d1220",
          800: "#111827",
          700: "#1c2436",
          600: "#2a3348",
          500: "#3d4864",
        },
        accent: {
          400: "#7c8cff",
          500: "#5b6cf9",
          600: "#4552e0",
        },
        signal: {
          green: "#34d399",
          amber: "#fbbf24",
          red: "#f87171",
          blue: "#60a5fa",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(circle at 50% 0%, rgba(91,108,249,0.15), transparent 60%)",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(124,140,255,0.15), 0 8px 30px rgba(91,108,249,0.15)",
      },
    },
  },
  plugins: [],
};

export default config;
