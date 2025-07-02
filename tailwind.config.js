/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      sans: ['Poppins', ...defaultTheme.fontFamily.sans]
    },
  },
  plugins: [],
} 