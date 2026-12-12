const fg = require('fast-glob')
const fs = require('fs')
const path = require('path')

const SOURCE_GLOBS = [
  './app/**/*.{js,ts,jsx,tsx,mdx}',
  './components/**/*.{js,ts,jsx,tsx,mdx}',
  './lib/**/*.{js,ts,jsx,tsx,mdx}',
  './app/globals.css',
]

// Usually (Vercel, most machines) Tailwind scans the globs itself and tells the build
// which files it read, so the CSS is rebuilt as soon as a new class is used.
// A project folder whose name contains glob characters, like "cataleya-residence+(3)"
// (Windows copies), breaks Tailwind's glob matching; there the files are read up front
// instead. That fallback is invisible to the build cache, so after adding classes there,
// restart `next dev` (or delete .next/cache before a build).
const folderHasGlobChars = /[()[\]{}*?!+@]/.test(__dirname)

const content = folderHasGlobChars
  ? fg.sync(SOURCE_GLOBS, { cwd: __dirname, absolute: true }).map((file) => ({
      raw: fs.readFileSync(file, 'utf8'),
      extension: path.extname(file).slice(1) || 'html',
    }))
  : { relative: true, files: SOURCE_GLOBS }

/** @type {import('tailwindcss').Config} */
module.exports = {
  content,
  theme: {
    extend: {
      colors: {
        gold: {
          DEFAULT: '#C9A227',
          light: '#D9B44A',
          dark: '#A8841F',
          // Text on light backgrounds: 5.1:1 on ivory (WCAG AA). Brand gold stays for lines, icons and dark sections.
          deep: '#86650D',
          muted: 'rgba(201,162,39,0.20)',
        },
        champagne: {
          DEFAULT: '#F2E3C6',
          light: '#FAF5EC',
          dark: '#E8D0A9',
        },
        ivory: {
          DEFAULT: '#FAF8F4',
          warm: '#F5F0E8',
        },
        charcoal: {
          DEFAULT: '#1C1C1C',
          light: '#2E2E2E',
          muted: '#4A4A4A',
        },
        taupe: {
          // Was #8B7355 (4.2:1 on ivory); now 5.3:1 so body text passes WCAG AA.
          DEFAULT: '#7A644A',
          light: '#A89070',
          pale: '#D4C4A8',
        },
        rosegold: '#B76E79',
      },
      // Jost is loaded as a variable font (300..600). 350 reads better than 300 at small sizes;
      // Cormorant Garamond has no 350, so serif text stays at 300.
      fontWeight: {
        light: '350',
      },
      fontFamily: {
        serif: ['Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['Jost', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 4px 40px rgba(0, 0, 0, 0.08)',
        'luxury-lg': '0 8px 60px rgba(0, 0, 0, 0.12)',
        card: '0 2px 20px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 8px 40px rgba(0, 0, 0, 0.12)',
      },
      animation: {
        'fade-up': 'fadeUp 0.7s ease forwards',
        'fade-in': 'fadeIn 0.5s ease forwards',
        'slide-in': 'slideIn 0.6s ease forwards',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
    },
  },
  plugins: [],
}
