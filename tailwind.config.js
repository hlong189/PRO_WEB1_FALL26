module.exports = {
  content: ['./src/views/content/{faqs,policies,policy-detail,about,contact}.ejs', './src/views/layouts/static.ejs'],
  theme: { extend: { colors: { primary: '#12305A', 'primary-600': '#1D4E89', action: '#2563EB', accent: '#EA580C' }, fontFamily: { sans: ['Be Vietnam Pro', 'system-ui', 'sans-serif'] } } },
  corePlugins: { preflight: true },
};
