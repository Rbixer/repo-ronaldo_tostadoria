export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pine: '#1E3527',
        coffee: '#2D190F',
        cream: '#EDDAB2',
        gold: '#C6A15B',
        olive: '#6A6A44',
        cocoa: '#664522',
        roast: '#8A6244',
        paper: '#F4F1EB',
        canvas: '#F4F1EB',
        ink: '#1C1612',
        edge: '#E4DDD2',
        muted: '#6F675C',
      },
      fontFamily: {
        display: ['Fraunces', 'ui-serif', 'Georgia', 'serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.7) inset, 0 18px 40px rgba(28, 22, 18, 0.06)',
      },
    },
  },
  plugins: [],
};
