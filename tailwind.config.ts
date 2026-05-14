import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        brutal: "6px 6px 0 #111111",
        "brutal-sm": "3px 3px 0 #111111",
        "brutal-lg": "10px 10px 0 #111111"
      },
      colors: {
        ink: "#111111",
        paper: "#fff8e7",
        punch: "#ff4d3d",
        volt: "#d6ff32",
        pool: "#43d7ff",
        lilac: "#b8a4ff"
      },
      fontFamily: {
        display: ["Avenir Next Condensed", "Impact", "Haettenschweiler", "sans-serif"],
        body: ["Trebuchet MS", "Verdana", "sans-serif"]
      }
    }
  },
  plugins: []
} satisfies Config;
