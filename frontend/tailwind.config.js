/** @type {import('tailwindcss').Config} */

// Every value below that the design system owns is `var(--token)`, defined in
// src/styles/tokens.css. Tailwind here is a naming layer, not a second source
// of truth — change a color in tokens.css and the utility follows.
const token = (name) => `var(--${name})`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // ── Design-system palette (marketing + reskinned app) ───────────
        surface: {
          0: token('bg-0'),
          1: token('bg-1'),
          2: token('bg-2'),
          3: token('bg-3'),
        },
        line: {
          DEFAULT: token('border'),
          strong: token('border-strong'),
        },
        // "ink" rather than "fg" so `text-ink-1` reads as a color and does not
        // collide with Tailwind's own `fg`-less utilities.
        ink: {
          0: token('fg-0'),
          1: token('fg-1'),
          2: token('fg-2'),
          3: token('fg-3'),
        },
        brand: {
          400: token('brand-400'),
          500: token('brand-500'),
          600: token('brand-600'),
          950: token('brand-950'),
        },
        // Data colors. Reserved for data — never decoration.
        up: token('up'),
        degraded: token('degraded'),
        down: token('down'),
        info: token('info'),
        ssl: token('ssl'),
        ring: token('ring'),

        // ── Legacy ramp, kept so the not-yet-reskinned app pages compile ──
        // The base 50-950 steps are the app's custom slate ramp. The
        // 150/250/350/450/550/650/750/850 half-steps are interpolated between
        // their neighbors so classes like text-slate-450 and border-slate-250
        // resolve to a color instead of silently compiling to no CSS.
        slate: {
          50: '#fafafa',
          100: '#f4f4f5',
          150: '#ececee',
          200: '#e4e4e7',
          250: '#dcdce0',
          300: '#d4d4d8',
          350: '#bbbbc1',
          400: '#a1a1aa',
          450: '#898992',
          500: '#71717a',
          550: '#62626b',
          600: '#52525b',
          650: '#494951',
          700: '#3f3f46',
          750: '#2c2c31',
          800: '#18181b',
          850: '#131316',
          900: '#0e0e11',
          950: '#000000',
        },
        red: { 250: '#fdb8b8', 650: '#cb2121' },
        emerald: { 250: '#8bedc4', 350: '#51dda8', 650: '#058760' },
        amber: { 250: '#fddd6c', 350: '#fcc939' },
      },

      fontFamily: {
        sans: ['Geist Variable', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Geist Mono Variable', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },

      fontSize: {
        // [size, { lineHeight, letterSpacing, fontWeight }]
        'display-xl': ['clamp(2.75rem, 6vw, 5rem)', { lineHeight: '1', letterSpacing: '-0.03em', fontWeight: '700' }],
        'display-lg': ['clamp(2.25rem, 4.5vw, 3.5rem)', { lineHeight: '1.05', letterSpacing: '-0.02em', fontWeight: '700' }],
        'display-md': ['clamp(1.75rem, 3vw, 2rem)', { lineHeight: '1.15', letterSpacing: '-0.015em', fontWeight: '600' }],
        heading: ['1.25rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body-lg': ['1.125rem', { lineHeight: '1.55' }],
        eyebrow: ['0.75rem', { lineHeight: '1', letterSpacing: '0.12em', fontWeight: '500' }],
        metric: ['clamp(1.75rem, 3vw, 2.5rem)', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '600' }],
      },

      // Capped at 12px on purpose. Oversized radii are one of the clearest
      // tells of a template, so the scale makes them unreachable rather than
      // relying on everyone remembering not to type rounded-3xl.
      borderRadius: {
        none: '0',
        sm: 'var(--r-sm)',
        DEFAULT: 'var(--r-sm)',
        md: 'var(--r-md)',
        lg: 'var(--r-md)',
        xl: 'var(--r-lg)',
        '2xl': '12px',
        '3xl': '12px',
        full: '9999px', // status dots and avatars still need to be circles
      },

      boxShadow: {
        // The only shadow in the system: floating mega menus and dropdowns.
        menu: 'var(--shadow-menu)',
        none: 'none',
      },

      transitionTimingFunction: {
        out: 'var(--ease)',
      },

      maxWidth: {
        container: '1280px',
        measure: '52ch', // hero sub-copy and lead paragraphs
      },

      spacing: {
        section: '6rem', // 96px desktop section rhythm
      },

      keyframes: {
        'status-pulse': {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.9)', opacity: '0' },
        },
        'menu-in': {
          from: { opacity: '0', transform: 'translateY(-4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'tab-in': {
          from: { opacity: '0', transform: 'translateX(8px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },

      animation: {
        'status-pulse': 'status-pulse 2s var(--ease) infinite',
        'menu-in': 'menu-in var(--t-menu) var(--ease) both',
        'tab-in': 'tab-in 240ms var(--ease) both',
      },
    },
  },
  plugins: [],
}
