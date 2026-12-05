import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#071325",
          900: "#0c1f35",
          800: "#122d4a",
          700: "#1a3d66",
        },
        brand: {
          orange: "#ff7a59",
          blue: "#2f6fed",
          cyan: "#53d4ff",
          slate: "#edf4ff",
        },
        esdx: {
          900: "#071325",
          800: "#0f233d",
          700: "#183456",
          600: "#2f6fed",
          500: "#4a8af7",
          100: "#edf4ff",
          50: "#f6f9ff",
        },
      },
      boxShadow: {
        soft: "0 16px 40px rgba(15, 35, 61, 0.08)",
        glow: "0 12px 32px rgba(47, 111, 237, 0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
