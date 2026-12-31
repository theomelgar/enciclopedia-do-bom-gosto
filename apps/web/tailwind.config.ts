import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
      primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          dark: "rgb(var(--primary-dark) / <alpha-value>)",
          accent: "rgb(var(--primary-accent) / <alpha-value>)",
        },
        background: "rgb(var(--background) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        neutral: "rgb(var(--neutral) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        olive: {
          DEFAULT: "rgb(var(--olive) / <alpha-value>)",
          accent: "rgb(var(--olive-accent) / <alpha-value>)",
        },
        amber: {
          DEFAULT: "rgb(var(--amber) / <alpha-value>)",
          soft: "rgb(var(--amber-soft) / <alpha-value>)",
          "soft-text": "rgb(var(--amber-soft-text) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "rgb(var(--destructive) / <alpha-value>)",
          bg: "rgb(var(--destructive-bg) / <alpha-value>)",
        },
        text: "rgb(var(--text) / <alpha-value>)",
        cover: {
          DEFAULT: "rgb(var(--cover) / <alpha-value>)",
          edge: "rgb(var(--cover-edge) / <alpha-value>)",
          text: "rgb(var(--cover-text) / <alpha-value>)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Fraunces", "serif"],
        sans: ["var(--font-sans)", "Inter", "sans-serif"],
      },
      borderRadius: { xl: "1rem" },
    },
  },
  plugins: [],
} satisfies Config;
