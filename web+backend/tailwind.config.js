/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vicia: {
          primary: '#6200EA',
          'primary-hover': '#5000C2',
          accent: '#8E62FA',
          soft: '#F0E6FF',
          bg: '#F9F9F9',
          surface: '#FFFFFF',
          ink: '#18181B',
          muted: '#64748B',
        },
      },
      borderRadius: {
        card: '16px',
        control: '12px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.06), 0 4px 16px rgba(98, 0, 234, 0.04)',
        'card-hover': '0 4px 12px rgba(15, 23, 42, 0.08), 0 8px 24px rgba(98, 0, 234, 0.08)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
