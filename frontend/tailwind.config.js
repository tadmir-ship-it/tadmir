/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#0A3ECC', dark: '#0832a8', soft: '#eef2fd' },
        page: '#F6F8FC',
        line: { DEFAULT: '#E4E9F0', soft: '#EEF2F7', strong: '#DADCE0' },
        ink: { DEFAULT: '#202124', 2: '#5F6368', 3: '#3C4043' },
      },
      fontFamily: {
        sans: ['Roboto', '"Noto Sans JP"', 'Meiryo', '"Hiragino Kaku Gothic ProN"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
