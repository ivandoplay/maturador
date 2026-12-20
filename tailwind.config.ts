import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#152238",
        muted: "#718096",
        brand: "#4263eb",
        surface: "#f5f7fb"
      },
      boxShadow: {
        soft: "0 8px 30px rgba(22, 34, 56, 0.06)"
      }
    }
  },
  plugins: []
};

export default config;
