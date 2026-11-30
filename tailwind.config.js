/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"gg sans"',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      colors: {
        brand: {
          primary: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          'primary-hover':
            'rgb(var(--brand-primary-hover-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--brand-secondary-rgb) / <alpha-value>)',
          silver: 'rgb(var(--brand-silver-rgb) / <alpha-value>)',
          white: 'rgb(var(--brand-white-rgb) / <alpha-value>)',
          black: 'rgb(var(--brand-black-rgb) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
}
