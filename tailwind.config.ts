import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FAFAF9",
        surface: "#FFFFFF",
        ink: "#111214",
        body: "#3F4348",
        muted: "#71767D",
        line: "#E7E6E3",
        "line-strong": "#D6D5D0",
        accent: "#2563EB",
        "accent-strong": "#1D4ED8",
        "accent-soft": "#EFF4FF",
        danger: "#B42318",
        "danger-soft": "#FEF3F2",
        success: "#067647",
        "success-soft": "#ECFDF3",
        warn: "#B54708",
        "warn-soft": "#FFFAEB",
      },
      borderRadius: {
        card: "1rem",
        field: "0.625rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(17, 18, 20, 0.04), 0 8px 24px -16px rgba(17, 18, 20, 0.18)",
        lift: "0 2px 4px rgba(17, 18, 20, 0.04), 0 18px 40px -24px rgba(17, 18, 20, 0.28)",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Inter",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: ["Inter Tight", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      keyframes: {
        rise: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        scan: {
          "0%": { transform: "translateY(-4px)", opacity: "0" },
          "15%": { opacity: "1" },
          "85%": { opacity: "1" },
          "100%": { transform: "translateY(26px)", opacity: "0" },
        },
      },
      animation: {
        rise: "rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        scan: "scan 2.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
