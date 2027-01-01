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
        brand: {
          deep: "#064E50",
          deepdark: "#043A3C",
          turq: "#12C7C4",
          turqbright: "#35D6D0",
          lime: "#A8E600",
          green: "#38B84A",
          mint: "#D9F7ED",
          pale: "#EAF8DF",
          white: "#F8FCFB",
          slate: "#334155",
          amber: "#F4B740",
          coral: "#F07867",
          ink: "#0D2B2D",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        heading: ["var(--font-jakarta)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glass: "0 12px 34px -14px rgba(6, 78, 80, 0.22), inset 0 1px 0 rgba(255,255,255,0.65)",
        glasssm: "0 4px 14px -6px rgba(6, 78, 80, 0.16), inset 0 1px 0 rgba(255,255,255,0.6)",
        cardhover: "0 18px 44px -16px rgba(6, 78, 80, 0.30), inset 0 1px 0 rgba(255,255,255,0.7)",
        rail: "0 0 60px -12px rgba(6, 78, 80, 0.45)",
      },
      borderRadius: {
        xl2: "1.25rem",
        xl3: "1.75rem",
      },
      keyframes: {
        floaty: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
      animation: {
        floaty: "floaty 7s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
        pulseSoft: "pulseSoft 2.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
