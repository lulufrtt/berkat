/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f2f7f4',
          100: '#e0ede5',
          200: '#c2dcc9',
          300: '#94c1a2',
          400: '#5fa077',
          500: '#3d8058',
          600: '#2d6646',
          700: '#1B4332', // BERKAT primary deep forest green
          800: '#173829',
          900: '#122c20',
          950: '#0a1a13',
        },
        fresh: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
        },
        cream: {
          DEFAULT: '#FAF6EF',
          dark: '#F1EAE0',
        },
        amber: {
          soft: '#F4A261',
          warm: '#E76F51',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
      },
      boxShadow: {
        card: '0 1px 3px rgba(18, 44, 32, 0.08), 0 4px 16px rgba(18, 44, 32, 0.06)',
        'card-hover': '0 4px 8px rgba(18, 44, 32, 0.10), 0 12px 28px rgba(18, 44, 32, 0.10)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out both',
        'fade-in-up': 'fade-in-up 0.5s ease-out both',
      },
    },
  },
  plugins: [],
}
