import { Request } from 'express';
import { db } from '../db/index';
import { blogs, categories, services, settings } from '../db/schema';
import { eq, and, asc, desc, sql } from 'drizzle-orm';
import {
  CANONICAL_SITE_URL,
  DEFAULT_OG_IMAGE,
  EDITORIAL_BLOG_ARTICLES,
  PAGE_SEO_REGISTRY,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
  SeoConfig,
  TELEGRAM_URL,
  VISIBLE_FAQ_ITEMS,
  buildCanonicalUrl,
  generateArticleSchema,
  generateBreadcrumbSchema,
  generateCoreSchemaNodes,
  generateFaqSchema,
  getBlogArticleSeo,
} from '../utils/seo';
import { getCanonicalBaseUrl } from './sitemap';

export interface ResolvedSeoHtml {
  statusCode: number;
  noIndex: boolean;
  html: string;
}

const PUBLIC_ROUTE_MAP: Record<string, { key: string; breadcrumbName?: string }> = {
  '/': { key: 'home' },
  '/services': { key: 'services', breadcrumbName: 'Services' },
  '/api-docs': { key: 'api-docs', breadcrumbName: 'API Documentation' },
  '/blog': { key: 'blog', breadcrumbName: 'Blog' },
  '/about': { key: 'about', breadcrumbName: 'About Us' },
  '/contact': { key: 'contact', breadcrumbName: 'Contact Us' },
  '/login': { key: 'login', breadcrumbName: 'Login' },
  '/faq': { key: 'faq', breadcrumbName: 'FAQ' },
  '/child-panels': { key: 'child-panels', breadcrumbName: 'Child Panels' },
  '/affiliates': { key: 'affiliates', breadcrumbName: 'Affiliates' },
  '/terms': { key: 'terms', breadcrumbName: 'Terms of Service' },
  '/privacy': { key: 'privacy', breadcrumbName: 'Privacy Policy' },
};

const PRIVATE_SPA_PREFIXES = [
  '/register',
  '/signin',
  '/signup',
  '/dashboard',
  '/admin',
  '/account',
  '/wallet',
  '/orders',
  '/tickets',
  '/settings',
  '/profile',
  '/bharatpe_api',
  '/bharatpe-api',
  '/auth',
];

function escapeHtmlAttr(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceMetaByName(html: string, name: string, content: string): string {
  const escaped = escapeHtmlAttr(content);
  const regex = new RegExp(
    `<meta\\s+[^>]*name=["']${name}["'][^>]*\\/?>`,
    'i'
  );
  const tag = `<meta name="${name}" content="${escaped}" />`;
  if (regex.test(html)) {
    return html.replace(regex, tag);
  }
  return html.replace('</head>', `  ${tag}\n  </head>`);
}

function replaceMetaByProperty(html: string, property: string, content: string): string {
  const escaped = escapeHtmlAttr(content);
  const regex = new RegExp(
    `<meta\\s+[^>]*property=["']${property}["'][^>]*\\/?>`,
    'i'
  );
  const tag = `<meta property="${property}" content="${escaped}" />`;
  if (regex.test(html)) {
    return html.replace(regex, tag);
  }
  return html.replace('</head>', `  ${tag}\n  </head>`);
}

let cachedWebsiteUrl: string | undefined;
let cachedWebsiteUrlAt = 0;
let inFlightWebsiteUrlPromise: Promise<string | undefined> | null = null;

async function getCachedWebsiteUrl(): Promise<string | undefined> {
  const now = Date.now();
  if (now - cachedWebsiteUrlAt < 60_000) {
    return cachedWebsiteUrl;
  }
  if (!inFlightWebsiteUrlPromise) {
    inFlightWebsiteUrlPromise = db
      .select()
      .from(settings)
      .where(eq(settings.key, 'websiteUrl'))
      .limit(1)
      .then((rows) => {
        cachedWebsiteUrl = rows.length > 0 && rows[0].value ? rows[0].value : undefined;
        cachedWebsiteUrlAt = Date.now();
        return cachedWebsiteUrl;
      })
      .catch(() => cachedWebsiteUrl)
      .finally(() => {
        inFlightWebsiteUrlPromise = null;
      });
  }
  return inFlightWebsiteUrlPromise;
}

let cachedActiveTheme: 'default' | 'charcoal-orange' = 'default';
let cachedActiveThemeAt = 0;
let inFlightActiveThemePromise: Promise<'default' | 'charcoal-orange'> | null = null;

export function invalidateSeoThemeCache() {
  cachedActiveThemeAt = 0;
  inFlightActiveThemePromise = null;
}

async function getCachedActiveTheme(): Promise<'default' | 'charcoal-orange'> {
  const now = Date.now();
  if (now - cachedActiveThemeAt < 10_000) {
    return cachedActiveTheme;
  }
  if (!inFlightActiveThemePromise) {
    inFlightActiveThemePromise = db
      .select()
      .from(settings)
      .where(eq(settings.key, 'activeTheme'))
      .limit(1)
      .then((rows) => {
        const val = rows.length > 0 && rows[0].value ? String(rows[0].value).trim() : 'default';
        cachedActiveTheme = val === 'charcoal-orange' ? 'charcoal-orange' : 'default';
        cachedActiveThemeAt = Date.now();
        return cachedActiveTheme;
      })
      .catch(() => cachedActiveTheme)
      .finally(() => {
        inFlightActiveThemePromise = null;
      });
  }
  return inFlightActiveThemePromise;
}

let cachedPublishedBlogs: Array<{ slug: string; title: string; excerpt: string }> = [];
let cachedPublishedBlogsAt = 0;

export function invalidateSeoBlogsCache() {
  cachedPublishedBlogsAt = 0;
}

async function getCachedPublishedBlogsForSsr() {
  const now = Date.now();
  if (now - cachedPublishedBlogsAt < 60_000 && cachedPublishedBlogs.length > 0) {
    return cachedPublishedBlogs;
  }
  try {
    const rows = await db
      .select({
        id: blogs.id,
        title: blogs.title,
        slug: blogs.slug,
        content: blogs.content,
      })
      .from(blogs)
      .where(eq(blogs.status, 'published'))
      .orderBy(desc(blogs.createdAt))
      .limit(100);

    cachedPublishedBlogs = rows.map((b) => ({
      slug: (b.slug || String(b.id)).trim(),
      title: b.title,
      excerpt: b.content.replace(/\s+/g, ' ').trim().slice(0, 170),
    }));
    cachedPublishedBlogsAt = Date.now();
  } catch {
    // fallback safely to cached / editorial articles
  }
  return cachedPublishedBlogs;
}

interface SsrServiceItem {
  id: number;
  name: string;
  categoryName: string;
  pricePerThousand: number;
  minAmount: number;
  maxAmount: number;
}

let cachedPublicServicesSummary: {
  totalCount: number;
  categoryNames: string[];
  items: SsrServiceItem[];
} = {
  totalCount: 0,
  categoryNames: [],
  items: [],
};
let cachedPublicServicesAt = 0;

async function getCachedPublicServicesForSsr() {
  const now = Date.now();
  if (now - cachedPublicServicesAt < 60_000 && cachedPublicServicesSummary.items.length > 0) {
    return cachedPublicServicesSummary;
  }
  try {
    const [countRows, catRows, itemRows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(services)
        .where(eq(services.status, 'active')),
      db
        .select({ name: categories.name })
        .from(categories)
        .where(eq(categories.status, 'active'))
        .orderBy(asc(categories.sortOrder), asc(categories.id))
        .limit(25),
      db
        .select({
          id: services.id,
          name: services.name,
          categoryName: categories.name,
          pricePerThousand: services.pricePerThousand,
          minAmount: services.minAmount,
          maxAmount: services.maxAmount,
        })
        .from(services)
        .leftJoin(categories, eq(services.categoryId, categories.id))
        .where(eq(services.status, 'active'))
        .orderBy(asc(services.sortOrder), asc(services.id))
        .limit(40),
    ]);

    cachedPublicServicesSummary = {
      totalCount: Number(countRows[0]?.count || itemRows.length || 0),
      categoryNames: catRows.map((c) => c.name).filter(Boolean),
      items: itemRows.map((r) => ({
        id: r.id,
        name: r.name,
        categoryName: r.categoryName || 'Social Media',
        pricePerThousand: Number(r.pricePerThousand || 0),
        minAmount: Number(r.minAmount || 10),
        maxAmount: Number(r.maxAmount || 10000),
      })),
    };
    cachedPublicServicesAt = Date.now();
  } catch {
    // Fallback cleanly if DB is temporarily unavailable
  }
  return cachedPublicServicesSummary;
}

function buildSsrBodyHtml(
  normalizedPath: string,
  seoConfig: SeoConfig,
  matchedArticle: {
    slug: string;
    title: string;
    excerpt?: string;
    content?: string;
    author?: string;
    category?: string;
    coverImage?: string;
    publishedIso?: string;
  } | null,
  blogListingItems: Array<{ slug: string; title: string; excerpt: string }>,
  servicesSummary: {
    totalCount: number;
    categoryNames: string[];
    items: SsrServiceItem[];
  },
  activeTheme: 'default' | 'charcoal-orange' = 'default'
): string {
  if (seoConfig.noIndex) {
    return '';
  }

  const isDark = activeTheme === 'charcoal-orange';
  const pal = isDark
    ? {
        pageBg: '#242424',
        cardBg: '#2F2E31',
        border: '#3A393D',
        textPrimary: '#F1F1F3',
        textBody: '#D4D4D8',
        textMuted: '#B8B8C0',
        pillBg: '#2F2E31',
        pillBorder: '#3A393D',
        accent: '#C84918',
        accentText: '#E86A34',
        inputBg: '#222222',
      }
    : {
        pageBg: '#FAF7EE',
        cardBg: '#FFFDF9',
        border: '#EAE3D2',
        textPrimary: '#1c1917',
        textBody: '#44403c',
        textMuted: '#57534e',
        pillBg: '#F5EFE0',
        pillBorder: '#E0D5BE',
        accent: '#dc2626',
        accentText: '#ef1b1b',
        inputBg: '#fff',
      };

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/services', label: 'Services' },
    { href: '/blog', label: 'Blog' },
    { href: '/about', label: 'About Us' },
    { href: '/child-panels', label: 'Child Panels' },
    { href: '/contact', label: 'Contact Us' },
    { href: '/api-docs', label: 'API Documentation' },
    { href: '/login', label: 'Login' },
    { href: '/faq', label: 'FAQ' },
  ];

  const headerHtml = `<header style="max-width:1152px;margin:12px auto 0;padding:0 16px;">
    <div style="background:${pal.cardBg};border:1px solid ${pal.border};border-radius:20px;padding:10px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 1px 2px rgba(0,0,0,0.04);">
      <a href="/" aria-label="YouthSMM Homepage" class="animated-logo-banner" style="display:inline-flex;align-items:center;text-decoration:none;"><picture style="display:block;height:48px;"><source type="image/webp" srcset="/assets/brand-logo-christmas-sm.webp 320w, /assets/brand-logo-christmas.webp 420w" sizes="(max-width: 640px) 155px, 190px" /><img class="animated-logo-banner-img" src="/assets/brand-logo-christmas.png" alt="YouthSMM — SMM Panel" width="155" height="52" fetchpriority="high" decoding="sync" style="height:48px;width:auto;max-width:100%;display:block;object-fit:contain;" /></picture></a>
      <nav aria-label="Primary Navigation" style="display:flex;flex-wrap:wrap;gap:10px;font-size:12px;font-weight:600;">
        ${navLinks.map((l) => `<a href="${l.href}" style="color:${pal.textBody};text-decoration:none;padding:6px 10px;border-radius:10px;border:1px solid ${pal.border};background:${pal.cardBg};">${escapeHtmlText(l.label)}</a>`).join('')}
      </nav>
    </div>
  </header>`;

  const footerHtml = `<footer style="max-width:1152px;margin:28px auto 0;padding:24px 20px;border-top:1px solid ${pal.border};color:${pal.textMuted};font-size:13px;background:${pal.cardBg};">
    <nav aria-label="Footer Navigation" style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:12px;">
      <a href="/services" style="color:${pal.textBody};text-decoration:none;">Services</a>
      <a href="/blog" style="color:${pal.textBody};text-decoration:none;">Blog</a>
      <a href="/about" style="color:${pal.textBody};text-decoration:none;">About Us</a>
      <a href="/child-panels" style="color:${pal.textBody};text-decoration:none;">Child Panels</a>
      <a href="/contact" style="color:${pal.textBody};text-decoration:none;">Contact Us</a>
      <a href="/api-docs" style="color:${pal.textBody};text-decoration:none;">API Documentation</a>
      <a href="/login" style="color:${pal.textBody};text-decoration:none;">Login</a>
      <a href="/faq" style="color:${pal.textBody};text-decoration:none;">FAQ</a>
      <a href="/affiliates" style="color:${pal.textBody};text-decoration:none;">Affiliates</a>
      <a href="/terms" style="color:${pal.textBody};text-decoration:none;">Terms of Service</a>
      <a href="/privacy" style="color:${pal.textBody};text-decoration:none;">Privacy Policy</a>
    </nav>
    <p>&copy; 2026 YouthSMM. All rights reserved.</p>
  </footer>`;

  const ssrHeroStyles = `<style>
    .ssr-hero-grid{display:grid;grid-template-columns:1fr;gap:28px;align-items:center}
    @media(min-width:768px){.ssr-hero-grid{grid-template-columns:7fr 5fr;gap:40px}}
    .ssr-hero-h1{font-size:clamp(1.65rem,4vw,3rem);font-weight:700;line-height:1.14;letter-spacing:-0.025em;color:${pal.textPrimary};margin:16px 0}
    .ssr-card{background:${pal.cardBg};border:1px solid ${pal.border};border-radius:24px;padding:24px;box-shadow:0 16px 32px -12px rgba(0,0,0,${isDark ? '0.35' : '0.18'})}
  </style>`;

  let mainContent = '';

  if (matchedArticle) {
    const safeCover =
      matchedArticle.coverImage &&
      /^(https?:\/\/|\/)/i.test(matchedArticle.coverImage.trim())
        ? matchedArticle.coverImage.trim()
        : '';
    const coverHtml = safeCover
      ? `<img src="${escapeHtmlAttr(safeCover)}" alt="${escapeHtmlAttr(matchedArticle.title)}" width="960" height="540" style="width:100%;max-height:420px;object-fit:cover;border-radius:16px;margin:14px 0;" />`
      : '';
    const dateLabel = matchedArticle.publishedIso
      ? `<time datetime="${escapeHtmlAttr(matchedArticle.publishedIso)}">${escapeHtmlText(
          new Date(matchedArticle.publishedIso).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })
        )}</time>`
      : '';
    const contentBlocks = (matchedArticle.content || matchedArticle.excerpt || '')
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 150)
      .map((line) => {
        if (line.startsWith('### ')) {
          return `<h3 style="font-size:1.1rem;font-weight:700;margin:16px 0 8px;color:${pal.textPrimary};">${escapeHtmlText(line.slice(4))}</h3>`;
        }
        if (line.startsWith('## ') || line.startsWith('# ')) {
          const text = line.replace(/^#{1,2}\s+/, '');
          return `<h2 style="font-size:1.3rem;font-weight:700;margin:20px 0 8px;color:${pal.textPrimary};">${escapeHtmlText(text)}</h2>`;
        }
        if (/^[-*]\s+/.test(line)) {
          return `<p style="margin:0 0 8px;padding-left:14px;line-height:1.65;">&bull; ${escapeHtmlText(line.replace(/^[-*]\s+/, ''))}</p>`;
        }
        return `<p style="margin:0 0 12px;line-height:1.7;">${escapeHtmlText(line)}</p>`;
      })
      .join('');
    const relatedHtml = blogListingItems.length > 0
      ? `<section aria-label="More Guides" style="margin-top:24px;padding-top:16px;border-top:1px solid ${pal.border};">
          <h2 style="font-size:15px;font-weight:700;margin:0 0 10px;color:${pal.textPrimary};">More Guides from YouthSMM</h2>
          <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:14px;">
            ${blogListingItems
              .filter((item) => item.slug !== matchedArticle.slug)
              .slice(0, 5)
              .map(
                (item) =>
                  `<li><a href="/blog/${encodeHtmlUriComponent(item.slug)}" style="color:${pal.accentText};text-decoration:none;font-weight:600;">${escapeHtmlText(item.title)}</a></li>`
              )
              .join('')}
          </ul>
        </section>`
      : '';
    mainContent = `<article class="ssr-card">
      <nav aria-label="Breadcrumb" style="font-size:12px;color:${pal.textMuted};"><a href="/" style="color:${pal.textBody};">Home</a> / <a href="/blog" style="color:${pal.textBody};">Blog</a> / <span>${escapeHtmlText(matchedArticle.title)}</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.15rem);font-weight:700;margin:12px 0;color:${pal.textPrimary};">${escapeHtmlText(matchedArticle.title)}</h1>
      <p style="color:${pal.textMuted};font-size:14px;">By ${escapeHtmlText(matchedArticle.author || 'YouthSMM Editorial Team')} &middot; ${escapeHtmlText(matchedArticle.category || 'Creator Growth')}${dateLabel ? ` &middot; ${dateLabel}` : ''}</p>
      ${coverHtml}
      <div style="margin-top:16px;color:${pal.textBody};">${contentBlocks}</div>
      ${relatedHtml}
      <p style="margin-top:20px;"><a href="/blog" style="color:${pal.accentText};font-weight:600;">&larr; Back to all YouthSMM Blog guides</a> &middot; <a href="/services" style="color:${pal.textBody};">Explore SMM Services</a></p>
    </article>`;
  } else if (normalizedPath === '/blog') {
    const articlesHtml = blogListingItems
      .map(
        (art) => `<article style="padding:14px 0;border-bottom:1px solid #EAE3D2;">
          <h2 style="font-size:18px;margin:0 0 6px;"><a href="/blog/${encodeHtmlUriComponent(art.slug)}" style="color:#1c1917;text-decoration:none;">${escapeHtmlText(art.title)}</a></h2>
          <p style="margin:0 0 8px;color:#57534e;">${escapeHtmlText(art.excerpt)}</p>
          <a href="/blog/${encodeHtmlUriComponent(art.slug)}" style="color:#dc2626;font-weight:700;font-size:13px;">Read full guide &rarr;</a>
        </article>`
      )
      .join('');
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Blog</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Creator Growth Guides &amp; Algorithm Blog</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <div aria-label="Published Articles" style="margin-top:12px;">${articlesHtml}</div></section>`;
  } else if (normalizedPath === '/services') {
    const catListHtml = servicesSummary.categoryNames.length
      ? `<p><strong>Active Categories:</strong> ${servicesSummary.categoryNames.map((c) => escapeHtmlText(c)).join(' &middot; ')}</p>`
      : '';
    const tableRowsHtml = servicesSummary.items
      .map(
        (s) => `<tr>
          <td style="padding:8px;border-bottom:1px solid #EAE3D2;">#${s.id}</td>
          <td style="padding:8px;border-bottom:1px solid #EAE3D2;">${escapeHtmlText(s.categoryName)}</td>
          <td style="padding:8px;border-bottom:1px solid #EAE3D2;">${escapeHtmlText(s.name)}</td>
          <td style="padding:8px;border-bottom:1px solid #EAE3D2;">$${s.pricePerThousand.toFixed(2)} / 1K</td>
          <td style="padding:8px;border-bottom:1px solid #EAE3D2;">${s.minAmount} - ${s.maxAmount}</td>
        </tr>`
      )
      .join('');
    const servicesTableHtml = tableRowsHtml
      ? `<section aria-label="Active Services Catalog" style="margin-top:18px;overflow-x:auto;">
          <h2>Live Wholesale SMM Services (${servicesSummary.totalCount > 0 ? servicesSummary.totalCount : servicesSummary.items.length} Active)</h2>
          <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left;">
            <thead>
              <tr style="background:#F5F0E4;">
                <th style="padding:8px;">ID</th>
                <th style="padding:8px;">Category</th>
                <th style="padding:8px;">Service Name</th>
                <th style="padding:8px;">Rate / 1K</th>
                <th style="padding:8px;">Min / Max</th>
              </tr>
            </thead>
            <tbody>${tableRowsHtml}</tbody>
          </table>
        </section>`
      : '';
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Services</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Services &amp; Wholesale SMM Pricing Catalog</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      ${catListHtml}
      <h2>Supported Social Media Platforms</h2>
      <p>Automated Instagram followers and Reels views, YouTube watch-time and subscribers, Telegram channel members, Facebook page engagement, TikTok views, and Spotify growth campaigns.</p>
      <h2>Reseller Features</h2>
      <p>Wholesale per-1K rates, instant automated order routing, minimum and maximum quantity transparency, refill-eligible packages, and API v2 compatibility. <a href="/login">Sign in to YouthSMM</a> or explore <a href="/child-panels">Reseller Child Panels</a>.</p>
      ${servicesTableHtml}</section>`;
  } else if (normalizedPath === '/about') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>About Us</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">About YouthSMM — Creator Growth Engine Since 2022</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>What is YouthSMM?</h2>
      <p>YouthSMM is India&apos;s leading automated Social Media Marketing (SMM) platform empowering content creators, influencers, digital marketers, small businesses, and agencies since 2022 to accelerate digital growth across all major networks.</p>
      <h2>Key Capabilities</h2>
      <ul>
        <li><strong>Instant Automated Delivery:</strong> Orders route automatically 24/7 through high-speed server APIs with zero manual delay.</li>
        <li><strong>Wholesale &amp; Affordable Pricing:</strong> Direct-source wholesale rates designed for creators and resellers.</li>
        <li><strong>100% Safe &amp; Password-Free:</strong> We never ask for social account passwords; all campaigns require only public links or usernames.</li>
        <li><strong>2,500+ Active Services:</strong> Complete growth solutions across Instagram, YouTube, Facebook, Telegram, TikTok, Twitter/X, and Spotify.</li>
        <li><strong>API &amp; Reseller Child Panels:</strong> Connect via REST API v2 or launch your own turnkey branded <a href="/child-panels">Child Panel</a>.</li>
        <li><strong>24/7 Dedicated Support:</strong> Priority ticket helpdesk and direct Telegram support channel.</li>
      </ul>
      <h2>How To Get Started in 3 Easy Steps</h2>
      <ol>
        <li>Create your free YouthSMM account or <a href="/login">sign in</a>.</li>
        <li>Add funds via instant UPI QR or cryptocurrency and pick from our <a href="/services">services catalog</a>.</li>
        <li>Track live delivery and automated status updates right from your dashboard.</li>
      </ol></section>`;
  } else if (normalizedPath === '/contact') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Contact Us</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Contact Us &amp; 24/7 Support Desk</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Direct Support Channels</h2>
      <ul>
        <li>WhatsApp Support Desk: ${escapeHtmlText(SUPPORT_PHONE)}</li>
        <li>Telegram Channel: <a href="${escapeHtmlAttr(TELEGRAM_URL)}">@securesmmtursted</a></li>
        <li>Email: <a href="mailto:${escapeHtmlAttr(SUPPORT_EMAIL)}">${escapeHtmlText(SUPPORT_EMAIL)}</a></li>
      </ul></section>`;
  } else if (normalizedPath === '/api-docs') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>API Documentation</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">API v2 Documentation for Resellers &amp; Developers</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Available REST API Endpoints</h2>
      <p>Connect your custom panel or automation script to /api/v2 for listing active services (action=services), placing automated orders (action=add), checking order progress (action=status), and verifying account balance (action=balance).</p></section>`;
  } else if (normalizedPath === '/login') {
    mainContent = `<div class="ssr-hero-grid">
      <div>
        <div style="display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:${pal.pillBg};border:1px solid ${pal.pillBorder};color:${pal.accentText};font-size:11px;font-weight:800;letter-spacing:0.06em;">RESELLER PORTAL ACCESS</div>
        <h2 class="ssr-hero-h1">Welcome Back to <span style="color:${pal.accentText};">YouthSMM Portal</span></h2>
        <p style="color:${pal.textMuted};font-size:15px;line-height:1.6;margin:0 0 18px;">${escapeHtmlText(seoConfig.description)}</p>
        <ul style="padding-left:18px;color:${pal.textBody};font-size:13px;line-height:1.7;">
          <li>Real-time order tracking &amp; automated refills across 2,400+ services</li>
          <li>Instant auto UPI QR, PhonePe, Google Pay &amp; USDT wallet top-up</li>
          <li>Turnkey white-label <a href="/child-panels" style="color:${pal.accentText};">Reseller Child Panels</a> &amp; <a href="/api-docs" style="color:${pal.accentText};">REST API v2</a></li>
        </ul>
      </div>
      <div class="ssr-card">
        <h1 style="font-size:22px;font-weight:700;margin:0 0 6px;color:${pal.textPrimary};">Sign In to Your Account</h1>
        <p style="margin:0 0 16px;color:${pal.textMuted};font-size:13px;">Sign in to manage your orders</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="padding:11px 14px;border:1px solid ${pal.border};border-radius:12px;background:${pal.inputBg};color:${isDark ? '#8E8E98' : '#a8a29e'};font-size:13px;">Username or Email</div>
          <div style="padding:11px 14px;border:1px solid ${pal.border};border-radius:12px;background:${pal.inputBg};color:${isDark ? '#8E8E98' : '#a8a29e'};font-size:13px;">Password</div>
          <div style="padding:12px 16px;border-radius:14px;background:${pal.accent};color:#fff;font-weight:700;font-size:14px;text-align:center;">Sign in</div>
        </div>
      </div>
    </div>`;
  } else if (normalizedPath === '/faq') {
    const faqHtml = VISIBLE_FAQ_ITEMS.map(
      (f) => `<section style="margin-bottom:14px;"><h2>${escapeHtmlText(f.question)}</h2><p>${escapeHtmlText(f.answer)}</p></section>`
    ).join('');
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>FAQ</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Frequently Asked Questions &amp; Order Help</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      ${faqHtml}</section>`;
  } else if (normalizedPath === '/child-panels') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Child Panels</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">White-Label Reseller Child Panels Setup</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Launch Your Own Branded SMM Panel</h2>
      <p>Start a turnkey social media marketing storefront on your custom domain connected directly to YouthSMM infrastructure, with automated catalog syncing, flexible profit markups, and built-in payment gateways.</p>
      <h2>Included Reseller Features</h2>
      <ul>
        <li><strong>Custom Domain Setup:</strong> Point your domain nameservers with automated SSL security included.</li>
        <li><strong>100% Automated Sync:</strong> Orders submitted by your customers route seamlessly to YouthSMM with instant webhook status updates.</li>
        <li><strong>Custom Pricing &amp; Profits:</strong> Set your own wholesale or retail markup percentages per service and category.</li>
        <li><strong>Payment Gateways Ready:</strong> Accept instant UPI QR, cards, and cryptocurrency payments from your clients.</li>
      </ul>
      <p>Ready to launch? <a href="/login">Sign in to order your Child Panel</a>, explore our <a href="/services">Services Catalog</a>, review <a href="/api-docs">API v2 Documentation</a>, or read our <a href="/blog/how-to-launch-a-profitable-reseller-panel-with-youthsmm-child-panels">Reseller Child Panel Guide</a>.</p></section>`;
  } else if (normalizedPath === '/affiliates') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Affiliates</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Affiliate Partner Program — Lifetime Payouts</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Earn Lifetime Referral Commissions</h2>
      <p>Share your unique YouthSMM referral link and earn 5% to 10% lifetime commissions on deposits from referred creators and agencies.</p></section>`;
  } else if (normalizedPath === '/terms') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Terms of Service</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Terms of Service &amp; Order Refund Policy</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Order &amp; Refill Guidelines</h2>
      <p>Ensure target accounts remain public during active campaigns. Wallet credits and refill-eligible services operate under standard automated verification rules.</p></section>`;
  } else if (normalizedPath === '/privacy') {
    mainContent = `<section class="ssr-card"><nav aria-label="Breadcrumb" style="font-size:12px;color:#57534e;"><a href="/">Home</a> / <span>Privacy Policy</span></nav>
      <h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:700;margin:10px 0;color:#1c1917;">Privacy Policy &amp; User Data Protection</h1>
      <p style="color:#57534e;">${escapeHtmlText(seoConfig.description)}</p>
      <h2>Account &amp; Payment Security</h2>
      <p>YouthSMM never requests social media passwords and stores encrypted authentication and wallet records with strict data protection standards.</p></section>`;
  } else {
    mainContent = `<div class="ssr-hero-grid">
      <div>
        <div style="display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:${pal.pillBg};border:1px solid ${pal.pillBorder};color:${pal.accentText};font-size:11px;font-weight:800;letter-spacing:0.06em;">MAIN SMM PROVIDER</div>
        <h1 class="ssr-hero-h1">Grow Smarter With YouthSMM<br/><span style="color:${pal.accentText};">Powerful Social Media Solutions</span></h1>
        <p style="color:${pal.textMuted};font-size:15px;line-height:1.6;max-width:560px;margin:0 0 22px;">${escapeHtmlText(seoConfig.description)}</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;">
          <a href="/register" style="padding:13px 24px;border-radius:16px;background:${pal.accent};color:#fff;font-weight:700;font-size:14px;text-decoration:none;">Create Account</a>
          <a href="/services" style="padding:13px 24px;border-radius:16px;background:${pal.cardBg};border:1px solid ${pal.border};color:${pal.textPrimary};font-weight:700;font-size:14px;text-decoration:none;">Browse all services &rarr;</a>
        </div>
      </div>
      <div class="ssr-card">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;background:${isDark ? '#222222' : '#F5F0E4'};border:1px solid ${pal.border};padding:6px;border-radius:16px;margin-bottom:20px;font-size:13px;font-weight:700;text-align:center;">
          <span style="background:${pal.accent};color:#fff;padding:10px;border-radius:12px;">Sign in</span>
          <span style="color:${pal.textMuted};padding:10px;">Register</span>
        </div>
        <h2 style="font-size:21px;font-weight:700;margin:0 0 4px;color:${pal.textPrimary};">Welcome back</h2>
        <p style="margin:0 0 16px;color:${pal.textMuted};font-size:13px;">Sign in to manage your orders</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="padding:11px 14px;border:1px solid ${pal.border};border-radius:12px;background:${pal.inputBg};color:${isDark ? '#8E8E98' : '#a8a29e'};font-size:13px;">Your username</div>
          <div style="padding:11px 14px;border:1px solid ${pal.border};border-radius:12px;background:${pal.inputBg};color:${isDark ? '#8E8E98' : '#a8a29e'};font-size:13px;">&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</div>
          <div style="padding:12px 16px;border-radius:14px;background:${pal.accent};color:#fff;font-weight:700;font-size:14px;text-align:center;">Sign in</div>
        </div>
      </div>
    </div>
    ${
      blogListingItems.length > 0
        ? `<section aria-label="Latest Guides" style="margin-top:28px;padding:18px 20px;border-radius:20px;background:${pal.cardBg};border:1px solid ${pal.border};">
            <h2 style="font-size:15px;font-weight:700;margin:0 0 10px;color:${pal.textPrimary};">Latest Guides &amp; Blog Posts</h2>
            <ul style="margin:0;padding-left:18px;display:flex;flex-wrap:wrap;gap:8px 24px;font-size:13px;">
              ${blogListingItems
                .slice(0, 6)
                .map(
                  (art) =>
                    `<li><a href="/blog/${encodeHtmlUriComponent(art.slug)}" style="color:${pal.accentText};text-decoration:none;font-weight:600;">${escapeHtmlText(art.title)}</a></li>`
                )
                .join('')}
            </ul>
          </section>`
        : ''
    }`;
  }

  return `${ssrHeroStyles}<div style="min-height:100vh;background:${pal.pageBg};color:${pal.textPrimary};font-family:Inter,system-ui,-apple-system,sans-serif;">
    ${headerHtml}
    <main style="max-width:1152px;margin:0 auto;padding:28px 20px;">${mainContent}</main>
    ${footerHtml}
  </div>`;
}

function encodeHtmlUriComponent(val: string): string {
  return escapeHtmlAttr(encodeURIComponent(val));
}

export async function renderSeoHtml(req: Request, templateHtml: string): Promise<ResolvedSeoHtml> {
  const rawPath = (req.originalUrl || req.url || req.path || '/').split('?')[0];
  const normalizedPath = rawPath === '/' ? '/' : rawPath.toLowerCase().replace(/\/+$/, '');

  const [customDomain, activeTheme] = await Promise.all([
    getCachedWebsiteUrl(),
    getCachedActiveTheme(),
  ]);

  // In production or custom domain use resolved canonical URL; default cleanly to CANONICAL_SITE_URL
  const detectedBase = getCanonicalBaseUrl(req, customDomain);
  const siteUrl = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(detectedBase)
    ? CANONICAL_SITE_URL
    : detectedBase;

  let statusCode = 200;
  let seoConfig: SeoConfig = PAGE_SEO_REGISTRY.home;
  const schemaGraph: any[] = [...generateCoreSchemaNodes(siteUrl, normalizedPath === '/')];
  let matchedArticle: {
    slug: string;
    title: string;
    seoTitle?: string;
    excerpt?: string;
    content?: string;
    publishedIso?: string;
    modifiedIso?: string;
    author?: string;
    category?: string;
    keywords?: string;
    coverImage?: string;
  } | null = null;
  let blogListingItems: Array<{ slug: string; title: string; excerpt: string }> = [];
  let servicesSummary: {
    totalCount: number;
    categoryNames: string[];
    items: SsrServiceItem[];
  } = { totalCount: 0, categoryNames: [], items: [] };

  if (normalizedPath in PUBLIC_ROUTE_MAP) {
    const entry = PUBLIC_ROUTE_MAP[normalizedPath];
    seoConfig = PAGE_SEO_REGISTRY[entry.key] || PAGE_SEO_REGISTRY.home;

    const webPageType =
      normalizedPath === '/services'
        ? 'CollectionPage'
        : normalizedPath === '/blog'
        ? 'Blog'
        : normalizedPath === '/about'
        ? 'AboutPage'
        : normalizedPath === '/contact'
        ? 'ContactPage'
        : 'WebPage';

    const pageUrl = buildCanonicalUrl(seoConfig.canonicalPath || normalizedPath, siteUrl);
    schemaGraph.push({
      '@type': webPageType,
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: seoConfig.title,
      description: seoConfig.description,
      isPartOf: { '@id': `${siteUrl}/#website` },
    });

    if (entry.breadcrumbName) {
      const bc = generateBreadcrumbSchema(entry.breadcrumbName, normalizedPath, siteUrl);
      const { ['@context']: _ctx, ...bcNode } = bc;
      schemaGraph.push(bcNode);
    }
    if (normalizedPath === '/' || normalizedPath === '/faq') {
      const faq = generateFaqSchema();
      const { ['@context']: _ctx, ...faqNode } = faq;
      schemaGraph.push(faqNode);
    }
    if (normalizedPath === '/' || normalizedPath === '/blog') {
      const dbBlogs = await getCachedPublishedBlogsForSsr();
      const seen = new Set(dbBlogs.map((d) => d.slug));
      blogListingItems = [
        ...dbBlogs,
        ...EDITORIAL_BLOG_ARTICLES.filter((a) => !seen.has(a.slug)).map((a) => ({
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
        })),
      ];
    }
    if (normalizedPath === '/services') {
      servicesSummary = await getCachedPublicServicesForSsr();
    }
  } else if (normalizedPath.startsWith('/blog/')) {
    const slugParam = decodeURIComponent(rawPath.replace(/^\/blog\//i, '').replace(/\/+$/, '')).trim();
    const slugLower = slugParam.toLowerCase();

    // 1. Check built-in editorial articles
    const staticMatch = EDITORIAL_BLOG_ARTICLES.find((a) => a.slug.toLowerCase() === slugLower);
    if (staticMatch) {
      matchedArticle = staticMatch;
    } else {
      // 2. Check published blogs in PostgreSQL (case-insensitive slug match)
      try {
        const isNumericId = /^\d+$/.test(slugParam);
        const rows = await db
          .select({
            id: blogs.id,
            title: blogs.title,
            slug: blogs.slug,
            content: blogs.content,
            coverImage: blogs.coverImage,
            createdAt: blogs.createdAt,
            updatedAt: blogs.updatedAt,
          })
          .from(blogs)
          .where(
            and(
              eq(blogs.status, 'published'),
              isNumericId
                ? eq(blogs.id, parseInt(slugParam, 10))
                : sql`lower(${blogs.slug}) = ${slugLower}`
            )
          )
          .limit(1);

        if (rows.length > 0) {
          const b = rows[0];
          const cleanSlug = (b.slug || String(b.id)).trim();
          matchedArticle = {
            slug: cleanSlug,
            title: b.title,
            excerpt: b.content.replace(/\s+/g, ' ').trim().slice(0, 160),
            content: b.content,
            publishedIso: b.createdAt ? new Date(b.createdAt).toISOString() : undefined,
            modifiedIso: b.updatedAt ? new Date(b.updatedAt).toISOString() : undefined,
            category: 'Tutorial & Guide',
            coverImage: b.coverImage || undefined,
          };
          const dbBlogs = await getCachedPublishedBlogsForSsr();
          const seen = new Set(dbBlogs.map((d) => d.slug));
          blogListingItems = [
            ...dbBlogs,
            ...EDITORIAL_BLOG_ARTICLES.filter((a) => !seen.has(a.slug)).map((a) => ({
              slug: a.slug,
              title: a.title,
              excerpt: a.excerpt,
            })),
          ];
        }
      } catch (err) {
        console.warn('[SEO HTML] Blog lookup warning:', err);
      }
    }

    if (matchedArticle) {
      seoConfig = getBlogArticleSeo(matchedArticle, siteUrl);
      const bc = generateBreadcrumbSchema(
        [
          { name: 'Blog', path: '/blog' },
          { name: matchedArticle.title, path: `/blog/${matchedArticle.slug}` },
        ],
        undefined,
        siteUrl
      );
      const { ['@context']: _bcCtx, ...bcNode } = bc;
      const art = generateArticleSchema(matchedArticle, siteUrl);
      const { ['@context']: _artCtx, ...artNode } = art;
      schemaGraph.push(bcNode, artNode);
    } else {
      statusCode = 404;
      seoConfig = PAGE_SEO_REGISTRY.notFound;
    }
  } else if (
    PRIVATE_SPA_PREFIXES.some(
      (prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
    )
  ) {
    statusCode = 200;
    const key =
      normalizedPath.startsWith('/admin')
        ? 'admin'
        : normalizedPath.startsWith('/dashboard')
        ? 'dashboard'
        : normalizedPath.includes('bharatpe')
        ? 'bharatpe-api'
        : normalizedPath.startsWith('/register') || normalizedPath.startsWith('/signup')
        ? 'register'
        : 'login';
    seoConfig = PAGE_SEO_REGISTRY[key] || PAGE_SEO_REGISTRY.auth;
  } else {
    // True 404 status code prevents Google Soft 404 indexing problems
    statusCode = 404;
    seoConfig = PAGE_SEO_REGISTRY.notFound;
  }

  const noIndex = Boolean(seoConfig.noIndex);
  const canonicalUrl = buildCanonicalUrl(seoConfig.canonicalPath || '/', siteUrl);
  const robotsContent = noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const image = seoConfig.image || DEFAULT_OG_IMAGE;

  let html = templateHtml;

  // Replace <title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoConfig.title)}</title>`);

  // Replace canonical link
  if (/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/i.test(html)) {
    html = html.replace(
      /<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/i,
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
    );
  } else {
    html = html.replace('</head>', `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  </head>`);
  }

  // Replace standard SEO meta tags
  html = replaceMetaByName(html, 'description', seoConfig.description);
  if (seoConfig.keywords && !noIndex) {
    html = replaceMetaByName(html, 'keywords', seoConfig.keywords);
  }
  html = replaceMetaByName(html, 'robots', robotsContent);
  html = replaceMetaByName(html, 'googlebot', robotsContent);
  html = replaceMetaByName(html, 'bingbot', robotsContent);

  // Replace Open Graph meta tags
  html = replaceMetaByProperty(html, 'og:type', seoConfig.ogType || 'website');
  html = replaceMetaByProperty(html, 'og:url', canonicalUrl);
  html = replaceMetaByProperty(html, 'og:title', seoConfig.title);
  html = replaceMetaByProperty(html, 'og:description', seoConfig.description);
  html = replaceMetaByProperty(html, 'og:image', image);
  html = replaceMetaByProperty(html, 'og:image:secure_url', image);
  html = replaceMetaByProperty(html, 'og:image:alt', seoConfig.title);

  // Replace Twitter Card meta tags
  html = replaceMetaByName(html, 'twitter:url', canonicalUrl);
  html = replaceMetaByName(html, 'twitter:title', seoConfig.title);
  html = replaceMetaByName(html, 'twitter:description', seoConfig.description);
  html = replaceMetaByName(html, 'twitter:image', image);
  html = replaceMetaByName(html, 'twitter:image:alt', seoConfig.title);

  // Inject route-accurate JSON-LD structured data (omit for noIndex/404 pages)
  const ldJsonBlock = noIndex
    ? ''
    : `<script id="youthsmm-ssr-ldjson" type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': schemaGraph,
      })}</script>`;

  html = html.replace(/<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');
  if (ldJsonBlock) {
    html = html.replace('</head>', `  ${ldJsonBlock}\n  </head>`);
  }

  // Stamp authoritative server theme onto <html> and <body> before first byte paints (zero cream/white flash)
  html = html.replace(/<html(\s[^>]*)?>/i, (_m, attrs = '') => {
    const cleaned = String(attrs).replace(/\sdata-theme=["'][^"']*["']/gi, '');
    return `<html${cleaned} data-theme="${activeTheme}">`;
  });
  if (activeTheme === 'charcoal-orange') {
    html = replaceMetaByName(html, 'theme-color', '#242424');
    html = html.replace(
      /<body(\s[^>]*)?>/i,
      `<body class="bg-[#242424] text-[#F1F1F3] antialiased selection:bg-[#C84918] selection:text-white" style="background-color:#242424;color:#F1F1F3;">`
    );
  }

  // Inject route-specific semantic SSR body content inside <div id="root"> so crawlers see unique H1, content & links immediately
  const ssrBodyHtml = buildSsrBodyHtml(
    normalizedPath,
    seoConfig,
    matchedArticle,
    blogListingItems,
    servicesSummary,
    activeTheme
  );
  if (ssrBodyHtml && /<div\s+id=["']root["']\s*>\s*<\/div>/i.test(html)) {
    html = html.replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i, `<div id="root">${ssrBodyHtml}</div>`);
  }

  return { statusCode, noIndex, html };
}
