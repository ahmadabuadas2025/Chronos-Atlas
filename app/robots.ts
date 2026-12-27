import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/og'],
        disallow: ['/api/', '/en/review', '/ar/review'],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
