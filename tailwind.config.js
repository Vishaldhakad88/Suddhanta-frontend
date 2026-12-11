/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#134E2A',
          dark: '#0F3D21',
          gold: '#F5B82E',
          goldDark: '#D99B16',
          light: '#F0FDF4',
          cream: '#FAF8F2',
          text: '#1F2937',
          muted: '#64748B',
          border: '#E5E7EB',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
