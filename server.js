// server.js — LuxeFinds Affiliate Landing Page Server
// Node.js 20 LTS | Express 4 | Security-hardened

require('dotenv').config();
const express = require('express');
const helmet  = require('helmet');
const compression = require('compression');
const morgan  = require('morgan');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── In-memory click analytics store ──────────────────────────────────
// In production: swap for a SQLite or Postgres DB
const clickStore = {};   // { productId: count }
let totalSessions = 0;
let pinterestSessions = 0;

// ── Middleware ────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'", "'unsafe-inline'"],
      styleSrc:   ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc:    ["'self'", "https://fonts.gstatic.com"],
      imgSrc:     ["'self'", "data:", "https://*.amazon.com", "https://*.ssl-images-amazon.com"],
      connectSrc: ["'self'"],
      frameSrc:   ["'none'"],
    },
  },
}));

app.use(compression());
app.use(morgan('combined'));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Session tracking middleware ───────────────────────────────────────
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/index.html') {
    totalSessions++;
    const ref = req.headers.referer || '';
    const utm = req.query.utm_source || '';
    if (ref.includes('pinterest') || utm === 'pinterest') pinterestSessions++;
  }
  next();
});

// ── Routes ───────────────────────────────────────────────────────────

// Serve the landing page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// POST /api/track — record a product click
app.post('/api/track', (req, res) => {
  const { productId, source } = req.body;
  if (!productId || typeof productId !== 'string') {
    return res.status(400).json({ error: 'productId required' });
  }
  clickStore[productId] = (clickStore[productId] || 0) + 1;
  res.json({ ok: true, clicks: clickStore[productId] });
});

// GET /api/analytics — returns aggregated stats
app.get('/api/analytics', (req, res) => {
  const sorted = Object.entries(clickStore).sort((a, b) => b[1] - a[1]);
  res.json({
    totalClicks:      Object.values(clickStore).reduce((a,b) => a+b, 0),
    uniqueProducts:   Object.keys(clickStore).length,
    topProduct:       sorted[0] ? { id: sorted[0][0], clicks: sorted[0][1] } : null,
    allProducts:      sorted,
    totalSessions,
    pinterestSessions,
  });
});

// GET /sitemap.xml — SEO sitemap
app.get('/sitemap.xml', (req, res) => {
  const host = `${req.protocol}://${req.get('host')}`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${host}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${host}/#fitness</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${host}/#decor</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${host}/#space</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${host}/#gadgets</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${host}/#jewelry</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${host}/#fashion</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
</urlset>`;
  res.header('Content-Type', 'application/xml').send(xml);
});

// GET /robots.txt
app.get('/robots.txt', (req, res) => {
  const host = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nSitemap: ${host}/sitemap.xml`
  );
});

// ── 404 catch-all ─────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║  LuxeFinds Server Running                ║
  ║  → http://localhost:${PORT}                 ║
  ║  → Analytics: /api/analytics             ║
  ╚══════════════════════════════════════════╝
  `);
});
