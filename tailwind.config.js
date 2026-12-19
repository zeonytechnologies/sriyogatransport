/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f9',
          100: '#d5e0f0',
          200: '#afc3e1',
          300: '#82a0ce',
          400: '#587cb9',
          500: '#395d9c',
          600: '#2a487f',
          700: '#203866',
          800: '#16284c',
          900: '#0d1b38',
          950: '#071024',
        },
      },
    },
  },
  plugins: [],
};
