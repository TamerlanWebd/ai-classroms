import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Google Classroom-inspired palette
        primary: {
          DEFAULT: "#1a73e8",
          dark: "#1557b0",
          light: "#e8f0fe",
        },
        surface: "#ffffff",
        background: "#f1f3f4",
        ink: {
          DEFAULT: "#202124",
          muted: "#5f6368",
        },
      },
      fontFamily: {
        sans: ["var(--font-roboto)", "Roboto", "Arial", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)",
        "card-hover": "0 1px 3px 0 rgba(60,64,67,.3), 0 4px 8px 3px rgba(60,64,67,.15)",
      },
    },
  },
  plugins: [],
};

export default config;
