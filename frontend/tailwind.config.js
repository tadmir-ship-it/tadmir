/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#0A3ECC', dark: '#0832a8', soft: '#eef2fd' },
        page: '#edf1f7',
      },
      fontFamily: {
        sans: ['Meiryo', '"Noto Sans JP"', '"Hiragino Kaku Gothic ProN"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
