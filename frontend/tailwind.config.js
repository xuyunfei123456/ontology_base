/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          1: '#F8EEFF',
          5: '#B833FF',
          6: '#A100FF',
          7: '#7500C0',
          DEFAULT: '#A100FF',
        },
        plum: {
          1: '#F3E8FA',
          5: '#5F1A91',
          6: '#460073',
          7: '#2E004D',
          DEFAULT: '#460073',
        },
        surface: {
          layout: '#F5F5F7',
          container: '#FFFFFF',
          border: '#E5E5EA',
          divider: '#F2F2F7',
        },
        ink: {
          primary: '#1D1D1F',
          secondary: '#6E6E73',
          disabled: '#AEAEB2',
        },
      },
      fontFamily: {
        brand: [
          'Google Sans Flex',
          'Google Sans',
          'Helvetica Neue',
          'sans-serif',
        ],
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'SF Pro Display',
          'Inter',
          'PingFang SC',
          'Hiragino Sans GB',
          'Microsoft YaHei',
          'sans-serif',
        ],
        mono: [
          'SF Mono',
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
}
