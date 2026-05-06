/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#4648d4",
        secondary: "#505f76",
        surface: "#f8f9fa",
      },
    },
  },
  plugins: [],
}
