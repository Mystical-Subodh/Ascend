import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#060913",
        surface: "#0c1222",
        cyan: "#00e5ff",
        violet: "#7c3aed",
        emerald: "#10b981",
        amber: "#f59e0b",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        hud: "0 0 0 1px rgba(0,229,255,0.2), 0 0 24px rgba(0,229,255,0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
