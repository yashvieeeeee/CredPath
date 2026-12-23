/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: 'var(--paper)',
          bright: 'var(--surface)',
        },
        surface: 'var(--surface)',
        ink: {
          DEFAULT: 'var(--ink)',
          muted: 'var(--ink-muted)',
        },
        rule: {
          DEFAULT: 'var(--rule)',
          light: 'var(--rule-light)',
        },
        cobalt: {
          DEFAULT: 'var(--cobalt)',
          deep: 'var(--cobalt-btn-hover)',
          btn: 'var(--cobalt-btn)',
          block: 'var(--cobalt-block)',
          tint: 'var(--cobalt-tint)',
        },
        annotate: {
          DEFAULT: 'var(--cobalt)',
          tint: 'var(--cobalt-tint)',
        },
        zone: {
          green: 'var(--zone-green)',
          'green-text': 'var(--zone-green-text)',
          teal: 'var(--zone-teal)',
          'teal-text': 'var(--zone-teal-text)',
          marigold: 'var(--zone-marigold)',
          'marigold-text': 'var(--zone-marigold-text)',
          red: 'var(--zone-red)',
          'red-text': 'var(--zone-red-text)',
        },
        urgent: {
          DEFAULT: 'var(--zone-red)',
          tint: 'var(--urgent-tint)',
        },
        violet: {
          DEFAULT: 'var(--violet)',
          btn: 'var(--violet-btn)',
          tint: 'var(--violet-tint)',
        },
        highlight: {
          DEFAULT: 'var(--highlight)',
          ink: 'var(--highlight-ink)',
        },
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'Times New Roman', 'serif'],
        sans: ['Schibsted Grotesk', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        control: '2px',
      },
    },
  },
  plugins: [],
};
