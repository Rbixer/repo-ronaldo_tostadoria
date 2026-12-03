export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pine: '#1E3527',
        coffee: '#2D190F',
        cream: '#EDDAB2',
        gold: '#B8924C',
        olive: '#6A6A44',
        cocoa: '#664522',
        paper: '#F4F1EB',
        canvas: '#F4F1EB',
        ink: '#1C1612',
        edge: '#E4DDD2',
        muted: '#6F675C',
      },
      fontFamily: {
        display: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28, 22, 18, 0.04), 0 12px 32px rgba(28, 22, 18, 0.04)',
      },
    },
  },
  plugins: [],
};
