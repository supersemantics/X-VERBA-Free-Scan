/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Super Semantics brand kit v1.0. Lime is used once per page at most.
      colors: {
        night: '#101614',
        forest: '#3A7B5F',
        sage: '#539D7B',
        mint: '#7CC9A4',
        lime: '#C6F84A',
        mist: '#E3EFE8',
        white: '#F4F6F2', // titles on dark
        soft: '#B9C6C0', // body text on dark
        panel: '#18211E', // cards on dark
        line: '#24302B', // card borders on dark
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
