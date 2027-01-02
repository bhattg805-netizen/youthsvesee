import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import { createServer as createViteServer } from "vite";

import apiRouter from './src/server/api';
import { sitemapHandler, robotsHandler } from './src/server/sitemap';
import { renderSeoHtml } from './src/server/seoHtml';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // High-performance gzip/deflate compression
  app.use(compression({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      if (req.headers['upgrade'] === 'websocket') return false;
      // In dev mode, let Vite middleware stream modules directly without compression overhead
      if (process.env.NODE_ENV !== 'production' && (req.path.startsWith('/@') || req.path.startsWith('/node_modules') || req.path.startsWith('/src/'))) {
        return false;
      }
      return compression.filter(req, res);
    }
  }));

  // Enable CORS for all domains (Cross-origin frontends, Vercel, Custom Domains, etc.)
  app.use(cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  }));

  app.use(cookieParser());

  // Body parser middlewares
  app.use(express.json({
    limit: '20mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));

  // API routes go here FIRST
  app.get("/api/health", (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json({ status: "ok", time: new Date() });
  });

  // Mount SMM API Router
  app.use('/api', apiRouter);

  // Catch-all for undefined /api/* routes so they NEVER fall through to HTML/Vite
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API route ${req.method} ${req.path} not found.` });
  });

  // Global Error Handler for /api/* requests
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      console.error('[API Handler Error]', err);
      res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
      return;
    }
    next(err);
  });

  // SEO Dynamic Sitemap & Robots.txt Routes (always evaluated before static middleware)
  app.get('/sitemap.xml', sitemapHandler);
  app.get('/robots.txt', robotsHandler);

  // Static assets serving with explicit favicon & PWA icon caching
  const publicPath = path.join(process.cwd(), 'public');
  app.use(express.static(publicPath, {
    index: false,
    maxAge: '1d',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.ico')) {
        res.setHeader('Content-Type', 'image/x-icon');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      } else if (filePath.endsWith('.svg')) {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (filePath.endsWith('.webp')) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (filePath.endsWith('.avif')) {
        res.setHeader('Content-Type', 'image/avif');
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      } else if (filePath.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=604800, stale-while-revalidate=86400' : 'public, max-age=86400');
      } else if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  }));

  const isHtmlPageRequest = (req: express.Request) => {
    if (req.method !== 'GET') return false;
    const p = req.path || '/';
    if (
      p === '/api' ||
      p.startsWith('/api/') ||
      p.startsWith('/@') ||
      p.startsWith('/src/') ||
      p.startsWith('/node_modules/') ||
      p.startsWith('/assets/')
    ) {
      return false;
    }
    // Skip requests with file extensions (e.g. .js, .css, .png, .svg, .ico, .map) or Vite internal queries
    if (/\.[a-zA-Z0-9]{1,8}$/.test(p)) return false;
    const rawUrl = req.originalUrl || '';
    if (rawUrl.includes('html-proxy') || rawUrl.includes('?import') || rawUrl.includes('direct')) {
      return false;
    }
    const accept = req.headers.accept || '';
    return accept.includes('text/html') || accept.includes('*/*') || accept === '';
  };

  // Vite middleware setup for assets/front-end rendering
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    app.use(async (req, res, next) => {
      if (!isHtmlPageRequest(req)) return next();
      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        let rawHtml = fs.readFileSync(indexPath, 'utf-8');
        rawHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const { statusCode, noIndex, html } = await renderSeoHtml(req, rawHtml);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        if (noIndex) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.status(statusCode).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const distTemplate = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : '';

    app.use(express.static(distPath, {
      index: false,
      maxAge: '1y',
      immutable: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        }
      }
    }));

    app.get('*', async (req, res) => {
      if (!isHtmlPageRequest(req) || !distTemplate) {
        res.status(404).end('Not Found');
        return;
      }
      const rawUrl = req.originalUrl || req.url || '/';
      const [p, queryPart] = rawUrl.split('?');
      const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim().toLowerCase();
      const cleanPath = p.length > 1 && p.endsWith('/') ? p.replace(/\/+$/, '') : p;
      if (rawHost === 'youthsmm.com' || (cleanPath !== p && (rawHost === 'www.youthsmm.com' || rawHost === 'youthsmm.com'))) {
        const qs = queryPart ? `?${queryPart}` : '';
        res.redirect(301, `https://www.youthsmm.com${cleanPath}${qs}`);
        return;
      }
      const { statusCode, noIndex, html } = await renderSeoHtml(req, distTemplate);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      if (noIndex) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      res.status(statusCode).send(html);
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Full-Stack SMM Panel Server running on port ${PORT}`);
  });
}

startServer();
