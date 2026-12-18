/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      // App-like motion (used with motion-safe:, so reduced-motion users get none)
      keyframes: {
        'tab-in':      { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        'screen-push': { from: { opacity: '0.4', transform: 'translateX(var(--push-from, 28px))' }, to: { opacity: '1', transform: 'none' } },
        'sheet-up':    { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        'fade-in':     { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop':         { '0%': { transform: 'scale(1)' }, '45%': { transform: 'scale(1.35)' }, '100%': { transform: 'scale(1)' } },
        'dot':         { '0%, 80%, 100%': { opacity: '0.35', transform: 'scale(0.8)' }, '40%': { opacity: '1', transform: 'scale(1)' } },
      },
      animation: {
        'tab-in':      'tab-in 180ms ease-out',
        'screen-push': 'screen-push 220ms ease-out',
        'sheet-up':    'sheet-up 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        'fade-in':     'fade-in 200ms ease-out',
        'pop':         'pop 350ms ease-out',
        'dot':         'dot 1s ease-in-out infinite',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
};
