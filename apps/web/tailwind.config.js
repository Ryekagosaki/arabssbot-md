/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#09090B',
        surface: '#121217',
        neon: '#A3E635',
        electric: '#22D3EE',
        hot: '#F43F5E'
      },
      boxShadow: {
        brutal: '4px 4px 0px 0px #A3E635',
        'brutal-cyan': '4px 4px 0px 0px #22D3EE',
        'brutal-white': '4px 4px 0px 0px #FFFFFF'
      }
    }
  },
  plugins: []
};
