/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Lime only marks where you are: the open page in the side panel, and the one question to answer.
      colors: {
        night: '#070B09',
        forest: '#0B7D5C', // buttons
        sage: '#0F9A72', // buttons, with the mouse over them
        mint: '#7CC9A4',
        lime: '#C6F84A',
        mist: '#DCE5E0',
        white: '#F2F5F1', // titles on dark
        soft: '#A9B6AF', // body text on dark
        panel: '#0C1411', // cards on dark
        line: '#22312A', // card borders on dark
        amber: '#F0C48D', // something stopped, or needs fixing
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], mono: ['JetBrains Mono', 'ui-monospace', 'monospace'] },
    },
  },
  plugins: [],
};
