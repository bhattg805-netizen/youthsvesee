import { Request, Response } from 'express';
import { db } from '../db/index';
import { blogs, settings } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import { CANONICAL_SITE_URL, EDITORIAL_BLOG_ARTICLES } from '../utils/seo';

// Canonical, indexable public pages included in sitemap.xml
const STATIC_PUBLIC_PAGES = [
  { path: '', changefreq: 'daily', priority: '1.0' },
  { path: '/services', changefreq: 'daily', priority: '0.9' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/about', changefreq: 'weekly', priority: '0.8' },
  { path: '/child-panels', changefreq: 'weekly', priority: '0.8' },
  { path: '/login', changefreq: 'weekly', priority: '0.8' },
  { path: '/contact', changefreq: 'monthly', priority: '0.8' },
  { path: '/api-docs', changefreq: 'weekly', priority: '0.8' },
  { path: '/faq', changefreq: 'weekly', priority: '0.7' },
  { path: '/affiliates', changefreq: 'monthly', priority: '0.6' },
  { path: '/terms', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy', changefreq: 'monthly', priority: '0.4' },
];

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Automatically detects the canonical domain from the request, database settings, or environment.
 */
export function getCanonicalBaseUrl(req?: Request, customDomainSetting?: string): string {
  // 1. Explicit domain configured in settings table
  if (customDomainSetting && /^https?:\/\//i.test(customDomainSetting.trim())) {
    const cleanCustom = customDomainSetting.trim().replace(/\/+$/, '');
    if (/^https?:\/\/youthsmm\.com$/i.test(cleanCustom)) {
      return CANONICAL_SITE_URL;
    }
    return cleanCustom;
  }

  // 2. Dynamic header inspection from the incoming request
  if (req) {
    const rawProto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const proto = rawProto.split(',')[0].trim();
    const rawHost = (req.headers['x-forwarded-host'] as string) || req.get('host') || '';
    const host = rawHost.split(',')[0].trim().toLowerCase();

    if (host && !host.includes('localhost') && !host.includes('127.0.0.1')) {
      if (host === 'youthsmm.com' || host === 'www.youthsmm.com') {
        return CANONICAL_SITE_URL;
      }
      const safeProto = proto === 'http' ? 'https' : proto;
      return `${safeProto}://${host}`;
    }
  }

  // 3. Environment variables
  const envUrl = (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VITE_APP_URL ||
    process.env.SITE_URL ||
    process.env.DOMAIN ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    if (/^https?:\/\/youthsmm\.com$/i.test(envUrl)) {
      return CANONICAL_SITE_URL;
    }
    return envUrl;
  }

  // 4. Local development host
  if (req) {
    const rawHost = (req.headers['x-forwarded-host'] as string) || req.get('host') || '';
    if (rawHost) {
      return `http://${rawHost.split(',')[0].trim()}`;
    }
  }

  // 5. Production canonical fallback
  return CANONICAL_SITE_URL;
}

/**
 * Generates dynamic XML sitemap.xml containing only canonical, indexable public URLs.
 */
export async function generateSitemapXml(baseUrl: string): Promise<string> {
  const currentDate = new Date().toISOString().split('T')[0];
  const cleanBase = baseUrl.replace(/\/+$/, '');

  const urls: Array<{
    loc: string;
    lastmod: string;
    changefreq: string;
    priority: string;
  }> = [];

  // 1. Canonical static public pages
  for (const page of STATIC_PUBLIC_PAGES) {
    urls.push({
      loc: page.path === '' ? `${cleanBase}/` : `${cleanBase}${page.path}`,
      lastmod: currentDate,
      changefreq: page.changefreq,
      priority: page.priority,
    });
  }

  // 2. Published blog posts from database
  const seenSlugs = new Set<string>();

  try {
    const publishedBlogs = await db
      .select({
        id: blogs.id,
        slug: blogs.slug,
        updatedAt: blogs.updatedAt,
        createdAt: blogs.createdAt,
      })
      .from(blogs)
      .where(eq(blogs.status, 'published'))
      .orderBy(desc(blogs.createdAt));

    for (const blog of publishedBlogs) {
      const identifier = (blog.slug || String(blog.id)).trim();
      if (identifier && !seenSlugs.has(identifier)) {
        seenSlugs.add(identifier);
        const lastmodDate = blog.updatedAt || blog.createdAt;
        const formattedDate = lastmodDate
          ? new Date(lastmodDate).toISOString().split('T')[0]
          : currentDate;

        urls.push({
          loc: `${cleanBase}/blog/${encodeURIComponent(identifier)}`,
          lastmod: formattedDate,
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    }
  } catch (err) {
    console.warn('[SITEMAP] Could not query dynamic blogs table:', err);
  }

  // 3. Built-in editorial articles if not overridden in DB
  for (const article of EDITORIAL_BLOG_ARTICLES) {
    if (!seenSlugs.has(article.slug)) {
      seenSlugs.add(article.slug);
      urls.push({
        loc: `${cleanBase}/blog/${encodeURIComponent(article.slug)}`,
        lastmod: article.modifiedIso.split('T')[0],
        changefreq: 'weekly',
        priority: '0.7',
      });
    }
  }

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  for (const item of urls) {
    xml += '  <url>\n';
    xml += `    <loc>${escapeXml(item.loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n`;
    xml += `    <changefreq>${escapeXml(item.changefreq)}</changefreq>\n`;
    xml += `    <priority>${escapeXml(item.priority)}</priority>\n`;
    xml += '  </url>\n';
  }

  xml += '</urlset>';
  return xml;
}

const DISALLOW_BLOCK = `# Disallow private admin, dashboard, auth, API and sensitive account pages
Disallow: /admin
Disallow: /admin/
Disallow: /dashboard
Disallow: /dashboard/
Disallow: /account
Disallow: /account/
Disallow: /wallet
Disallow: /wallet/
Disallow: /orders
Disallow: /orders/
Disallow: /tickets
Disallow: /tickets/
Disallow: /settings
Disallow: /settings/
Disallow: /profile
Disallow: /profile/
Disallow: /bharatpe_API
Disallow: /bharatpe-api
Disallow: /api/
Disallow: /auth/
Disallow: /register
Disallow: /signin
Disallow: /signup`;

/**
 * Generates robots.txt strictly following Google Robots Exclusion rules
 * (note: Googlebot rules must explicitly repeat Disallow paths when declared as its own group).
 */
export function generateRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');

  return `# robots.txt for YouthSMM

User-agent: *
Allow: /
Allow: /services
Allow: /api-docs
Allow: /blog
Allow: /blog/
Allow: /about
Allow: /contact
Allow: /login
Allow: /faq
Allow: /child-panels
Allow: /affiliates
Allow: /terms
Allow: /privacy
Allow: /favicon*
Allow: /apple-touch-icon*
Allow: /*.ico
Allow: /*.png
Allow: /*.svg
Allow: /site.webmanifest
${DISALLOW_BLOCK}

User-agent: Googlebot
Allow: /
Allow: /services
Allow: /api-docs
Allow: /blog
Allow: /blog/
Allow: /about
Allow: /contact
Allow: /login
Allow: /faq
Allow: /child-panels
Allow: /affiliates
Allow: /terms
Allow: /privacy
${DISALLOW_BLOCK}

User-agent: Googlebot-Image
Allow: /

# Sitemap Location
Sitemap: ${cleanBase}/sitemap.xml
`;
}

/**
 * Express handler for GET /sitemap.xml
 */
export async function sitemapHandler(req: Request, res: Response): Promise<void> {
  try {
    let customDomain: string | undefined;
    try {
      const rows = await db.select().from(settings).where(eq(settings.key, 'websiteUrl')).limit(1);
      if (rows.length > 0 && rows[0].value) {
        customDomain = rows[0].value;
      }
    } catch (_) {}

    const baseUrl = getCanonicalBaseUrl(req, customDomain);
    const xml = await generateSitemapXml(baseUrl);

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=300');
    res.status(200).send(xml);
  } catch (error) {
    console.error('[SITEMAP ERROR]', error);
    res.status(500).setHeader('Content-Type', 'text/plain').send('Failed to generate sitemap.');
  }
}

/**
 * Express handler for GET /robots.txt
 */
export async function robotsHandler(req: Request, res: Response): Promise<void> {
  try {
    let customDomain: string | undefined;
    try {
      const rows = await db.select().from(settings).where(eq(settings.key, 'websiteUrl')).limit(1);
      if (rows.length > 0 && rows[0].value) {
        customDomain = rows[0].value;
      }
    } catch (_) {}

    const baseUrl = getCanonicalBaseUrl(req, customDomain);
    const text = generateRobotsTxt(baseUrl);

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    res.status(200).send(text);
  } catch (error) {
    console.error('[ROBOTS.TXT ERROR]', error);
    res.status(500).setHeader('Content-Type', 'text/plain').send('User-agent: *\nAllow: /\n');
  }
}
