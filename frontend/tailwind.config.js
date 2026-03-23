/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: '#FAF8F4',
        champagne: '#F2EBE0',
        linen: '#E8DDD0',
        mink: '#9B8671',
        umber: '#6B5744',
        ebony: '#1C1816',
        pewter: '#7A756F',
        smoke: '#C8C2BB',
        gold: {
          300: '#E2C97E',
          400: '#D4B060',
          500: '#C19A42',
          600: '#A07D2E',
        },
        primary: {
          50: '#FAF8F4',
          100: '#F2EBE0',
          200: '#E8DDD0',
          400: '#9B8671',
          500: '#C19A42',
          600: '#A07D2E',
          700: '#6B5744',
          800: '#1C1816',
        },
      },
      fontFamily: {
        editorial: ['"Cormorant Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: ['Inter', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
      letterSpacing: {
        luxury: '0.3em',
        wider: '0.15em',
        wide: '0.08em',
      },
      transitionDuration: {
        400: '400ms',
        600: '600ms',
      },
    },
  },
  plugins: [],
};
