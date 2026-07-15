/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ['Playfair Display', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        primary: {
          DEFAULT: '#0f1b2d',
          foreground: '#ffffff',
          light: '#1a2744',
        },
        secondary: {
          DEFAULT: '#c8a84e',
          foreground: '#0f1b2d',
          light: '#e8d4a8',
          dark: '#b8943f',
        },
        accent: {
          DEFAULT: '#1a7a8a',
          foreground: '#ffffff',
        },
        destructive: {
          DEFAULT: '#dc2626',
          foreground: '#ffffff',
        },
        border: 'var(--border)',
        input: 'var(--input)',
        ring: '#c8a84e',
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        sidebar: {
          DEFAULT: '#0f1b2d',
          foreground: '#eae7e0',
          hover: '#1a2744',
          active: '#c8a84e',
        },
        gold: {
          50: '#faf6ea',
          100: '#f0e8c6',
          200: '#e8d4a8',
          300: '#d8bc78',
          400: '#c8a84e',
          500: '#b8943f',
          600: '#9a7a34',
          700: '#7d622b',
          800: '#5f4a22',
          900: '#423219',
        },
        navy: {
          50: '#e8eaed',
          100: '#c5c9d1',
          200: '#9ea5b3',
          300: '#778095',
          400: '#5a657e',
          500: '#3d4a67',
          600: '#2a3a55',
          700: '#1a2744',
          800: '#0f1b2d',
          900: '#080e1a',
        },
      },
      borderRadius: {
        'brand': '0.75rem',
      },
    },
  },
  plugins: [],
};
