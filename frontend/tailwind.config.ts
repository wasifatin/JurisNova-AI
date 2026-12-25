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
        brand: {
          mint: "#9CE7D5",
          bright: "#69D5BC",
          emerald: "#4CC6A9",
          deep: "#319E8B",
          forest: "#16786B",
        },
        dark: {
          bg: "#0C1923",
          secondary: "#11212D",
          elevated: "#1C3341",
          card: "#152937",
          border: "rgba(134, 250, 175, 0.13)",
        },
        light: {
          bg: "#F5FAF6",
          card: "#FFFFFF",
          text: "#13251B",
          subtext: "#617267",
          border: "#DFEAE1",
        }
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "primary-gradient": "linear-gradient(135deg, #9CE7D5 0%, #69D5BC 25%, #4CC6A9 50%, #319E8B 75%, #16786B 100%)",
        "secondary-gradient": "linear-gradient(135deg, #69D5BC 0%, #4CC6A9 45%, #16786B 100%)",
        "card-gradient": "linear-gradient(180deg, rgba(16, 37, 28, 0.6) 0%, rgba(13, 33, 25, 0.9) 100%)",
      },
      fontFamily: {
        sans: ["Manrope Variable", "Noto Sans Bengali Variable", "system-ui", "sans-serif"],
      },
      boxShadow: {
        "glow-sm": "0 0 15px rgba(86, 185, 169, 0.15)",
        "glow-md": "0 0 25px rgba(0, 215, 101, 0.22)",
        "card-subtle": "0 4px 20px -2px rgba(0, 0, 0, 0.35)",
      }
    },
  },
  plugins: [],
};

export default config;
