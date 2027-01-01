/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: 'var(--brand-primary, #1B365D)',
          dark: 'var(--brand-primary, #122642)',
          light: 'var(--brand-accent, #274B7D)',
        },
        tealSlate: {
          DEFAULT: 'var(--brand-accent, #2C5E7A)',
          light: 'var(--brand-accent, #3B7A9E)',
        },
      },
    },
  },
  plugins: [],
};
