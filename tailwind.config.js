/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0B1026',
        indigo2: '#1B1240',
        purple2: '#2D1B4E',
        'accent-cyan': '#22D3EE',
        'accent-violet': '#A78BFA',
        'accent-pink': '#F472B6',
        'accent-amber': '#FBBF24',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
};
