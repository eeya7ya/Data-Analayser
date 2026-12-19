import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{ts,tsx}",
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        magic: {
          // Brand primary (kept identical so existing print styles / PDFs
          // render the exact same red). The surfaces are the logo's
          // neutrals: no blue cast, just soft greys around red + graphite.
          // Printed sheets read the --mt-* CSS variables, not these.
          red: "#E2231A",
          ink: "#111827",
          soft: "#F5F5F6",
          border: "#E6E6E9",
          header: "#F2F2F4",
          highlight: "#FFF200",
          accent: "#606060", // logo graphite (was indigo)
          accent2: "#2B2B2B", // charcoal (was cyan)
          surface: "#FFFFFFcc", // translucent surface used for glass cards
          // Logo-matched neutrals for the dashboards: the logo is only brand
          // red + one graphite grey (#606060), so the boards are built from
          // that pair plus soft tints of it instead of a rainbow of accents.
          crimson: "#B8140D", // deep end of the red gradient (featured card)
          graphite: "#606060", // the logo's grey
          charcoal: "#2B2B2B", // headings / big numbers
          silver: "#C4C4C4", // third series colour
          mist: "#F4F4F5", // chip / track fill
          line: "#ECECEE", // hairline borders
          canvas: "#F6F6F7", // dashboard page background
        },
        // Brand scales that replace the old rainbow accents on inner pages.
        // `tone` = the logo's neutral greys (info / active / success states);
        // `warm` = soft tints of the brand red (warnings, "needs attention").
        tone: {
          50: "#F6F6F7",
          100: "#EEEEF0",
          200: "#E2E2E5",
          300: "#CBCBD0",
          400: "#8E8E93",
          500: "#4A4A4D",
          600: "#2B2B2B",
          700: "#262628",
          800: "#1F1F21",
          900: "#1C1C1E",
          950: "#121213",
        },
        warm: {
          50: "#FEF4F3",
          100: "#FDE6E4",
          200: "#FACDC9",
          300: "#F5ABA5",
          400: "#F08A84",
          500: "#E5675F",
          600: "#C84B42",
          700: "#A23931",
          800: "#7E2C26",
          900: "#5F211D",
          950: "#3A1411",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "mt-canvas":
          "radial-gradient(700px 500px at 0% 0%, rgba(255,255,255,0.9), transparent 70%), radial-gradient(900px 500px at 100% 0%, rgba(226,35,26,0.05), transparent 60%), linear-gradient(#EFEFF1, #EFEFF1)",
        "mt-glow":
          "linear-gradient(135deg, rgba(242,72,63,0.95) 0%, rgba(226,35,26,0.95) 50%, rgba(184,20,13,0.95) 100%)",
      },
      boxShadow: {
        "mt-soft":
          "0 1px 2px rgba(20,20,20,0.04), 0 8px 24px -12px rgba(20,20,20,0.14)",
        "mt-lift":
          "0 4px 12px rgba(20,20,20,0.06), 0 24px 60px -22px rgba(20,20,20,0.30)",
        // Neutral soft shadows for the logo-matched dashboard cards.
        "mt-card":
          "0 1px 2px rgba(20,20,20,0.04), 0 10px 30px -18px rgba(20,20,20,0.18)",
        "mt-card-hover":
          "0 2px 4px rgba(20,20,20,0.05), 0 20px 44px -22px rgba(20,20,20,0.30)",
        "mt-red": "0 14px 32px -14px rgba(226,35,26,0.60)",
      },
      keyframes: {
        "mt-float": {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "mt-pulse-soft": {
          "0%,100%": { opacity: "0.7" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        "mt-float": "mt-float 6s ease-in-out infinite",
        "mt-pulse-soft": "mt-pulse-soft 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
