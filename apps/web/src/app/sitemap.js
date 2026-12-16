const baseUrl = process.env.NEXTAUTH_URL || 'https://arabkoding.my.id';

export default function sitemap() {
  return [
    {
      url: baseUrl,
      lastModified: new Date()
    },
    {
      url: `${baseUrl}/commands`,
      lastModified: new Date()
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date()
    }
  ];
}