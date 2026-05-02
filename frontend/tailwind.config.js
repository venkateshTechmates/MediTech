/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#00685f",
        "primary-container": "#008378",
        "on-primary": "#ffffff",
        background: "#f5faf8",
        surface: "#f5faf8",
        "surface-container": "#eaefed",
        "surface-container-low": "#f0f5f2",
        "on-surface": "#171d1c",
        "on-surface-variant": "#3d4947",
        "outline-variant": "#bcc9c6",
        tertiary: "#924628",
        "tertiary-fixed": "#ffdbce",
      },
      fontFamily: {
        display: ["Manrope", "sans-serif"],
        body: ["Inter", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "0.5rem",
        md: "0.75rem",
        lg: "1rem",
        xl: "1.5rem",
      },
      boxShadow: {
        card: "0 4px 12px rgba(0,0,0,0.04)",
      },
    },
  },
  plugins: [],
};
