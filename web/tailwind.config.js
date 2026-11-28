/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Super Semantics website design system (supersemantics.org), Nov 2026.
        // The `verba` names are kept so every page picks the palette up from
        // here; the values are the site's.
        verba: {
          bg: '#11130F', // Ink: main background
          surface: '#191D15', // Dark surface: cards
          border: 'rgb(255 255 255 / 0.13)', // Subtle border (#FFFFFF21)
          accent: '#D0FA82', // Signature lime
          'accent-hover': '#E2FFB3', // Lime hover
          green: '#D0FA82', // "governed" uses the signature lime
          muted: '#9C9F96', // Muted gray
          olive: '#A9B09F', // Olive gray
          'olive-dark': '#646A5B', // Dark olive text
          deep: '#34521E', // Deep green
          paper: '#F0F0E7', // Paper: primary text
          // The site has no red or amber. These are muted to sit with the
          // palette, and are used only for finding severity and score bands.
          red: '#E08A72',
          amber: '#D9B86A',
        },
        // Primary text is Paper, not pure white, wherever `text-white` is used.
        white: '#F0F0E7',
        gray: {
          100: '#F0F0E7',
          200: '#DCDDD2',
          300: '#C4C8BA',
          400: '#A9B09F',
          500: '#9C9F96',
          600: '#646A5B',
          700: '#3A3F33',
          800: '#23271E',
          900: '#191D15',
        },
      },
      fontFamily: {
        sans: ['"DM Sans Variable"', '"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['"DM Sans Variable"', '"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // Body copy at 14-18px with a 1.7-1.9 line height (site spec).
        xs: ['0.75rem', { lineHeight: '1.6' }],
        sm: ['0.875rem', { lineHeight: '1.7' }],
        base: ['1rem', { lineHeight: '1.75' }],
        lg: ['1.125rem', { lineHeight: '1.8' }],
      },
      letterSpacing: {
        heading: '-0.05em',
      },
    },
  },
  plugins: [],
};
