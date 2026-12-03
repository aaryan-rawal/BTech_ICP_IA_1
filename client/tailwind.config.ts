import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#4F46E5',
          primaryHover: '#4338CA',
          accent: '#A3E635',
          danger: '#EF4444',
        },
        shell: {
          bg: '#0B0D12',
          surface: '#151922',
          surfaceRaised: '#1C2230',
          border: '#262E3F',
          text: '#E6E8EE',
          muted: '#98A2B3',
        },
      },
      fontFamily: {
        display: ['var(--font-jakarta)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['var(--font-dm-sans)', 'var(--font-jakarta)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['var(--font-fraunces)', 'Georgia', 'Cambria', 'serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      keyframes: {
        'cursor-blink': {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0' },
        },
      },
      animation: {
        'cursor-blink': 'cursor-blink 1.05s steps(1, end) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
