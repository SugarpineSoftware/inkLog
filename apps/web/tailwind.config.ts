import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        background: '#0a0a0a',
        surface: '#111111',
        'surface-2': '#1a1a1a',
        border: '#2a2a2a',
        accent: '#f59e0b',
        'accent-hover': '#d97706',
        muted: '#6b7280',
      },
    },
  },
  plugins: [],
};

export default config;
