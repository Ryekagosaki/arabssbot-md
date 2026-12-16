const baseUrl = process.env.NEXTAUTH_URL || 'https://arabkoding.my.id';

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/commands', '/login'],
      disallow: ['/dashboard', '/admin', '/api']
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}