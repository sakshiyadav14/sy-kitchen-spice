'use strict';

function getBaseUrl(req) {
  if (process.env.SITE_URL) {
    return process.env.SITE_URL.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildRobotsTxt(baseUrl) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin.html',
    'Disallow: /api/',
    'Disallow: /checkout',
    'Disallow: /payment',
    'Disallow: /order-confirmation',
    'Disallow: /orders',
    'Disallow: /profile',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    ''
  ].join('\n');
}

function buildSitemapXml(db, baseUrl) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
    { loc: `${baseUrl}/menu`, changefreq: 'daily', priority: '0.95', lastmod: today },
    { loc: `${baseUrl}/blogs`, changefreq: 'weekly', priority: '0.85', lastmod: today },
    { loc: `${baseUrl}/cart`, changefreq: 'weekly', priority: '0.5', lastmod: today },
    { loc: `${baseUrl}/login`, changefreq: 'monthly', priority: '0.4', lastmod: today },
    { loc: `${baseUrl}/register`, changefreq: 'monthly', priority: '0.4', lastmod: today }
  ];

  const dishes = db.prepare('SELECT slug, created_at FROM menu_items WHERE in_stock = 1').all();
  for (const d of dishes) {
    urls.push({
      loc: `${baseUrl}/food/${encodeURIComponent(d.slug)}`,
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: (d.created_at || today).slice(0, 10)
    });
  }

  const blogs = db.prepare('SELECT slug, published_at FROM blogs ORDER BY published_at DESC').all();
  for (const b of blogs) {
    urls.push({
      loc: `${baseUrl}/blog/${encodeURIComponent(b.slug)}`,
      changefreq: 'monthly',
      priority: '0.85',
      lastmod: (b.published_at || today).slice(0, 10)
    });
  }

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

module.exports = { getBaseUrl, buildRobotsTxt, buildSitemapXml };
