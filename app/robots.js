export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/admin.html', '/api/']
      }
    ],
    sitemap: 'https://optom-elektro.uz/sitemap.xml'
  };
}
