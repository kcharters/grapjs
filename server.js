const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const multer = require('multer');
const Stripe = require('stripe');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';

if (!JWT_SECRET) {
  throw new Error('Missing JWT_SECRET. Add it to your environment variables.');
}

const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY) : null;

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const uploadsDir = path.join(dataDir, 'uploads');
const publishedDir = path.join(dataDir, 'published');
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(publishedDir, { recursive: true });

const db = new Database(path.join(dataDir, 'app.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    data_json TEXT NOT NULL DEFAULT '{}',
    html TEXT NOT NULL DEFAULT '',
    css TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  );

  CREATE TABLE IF NOT EXISTS form_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal_cents INTEGER NOT NULL,
    total_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));
app.use('/published', express.static(publishedDir));

const signToken = (user) =>
  jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

const setAuthCookie = (res, token) => {
  res.cookie('auth_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const toSlug = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'page';

const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const toMoneyCents = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.round(parsed * 100);
};

const authRequired = (req, res, next) => {
  const token = req.cookies.auth_token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch (_err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const projectForUser = (projectId, userId) =>
  db.prepare('SELECT id, name, html, css, data_json AS dataJson FROM projects WHERE id = ? AND user_id = ?').get(projectId, userId);

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const projectAssetDir = path.join(uploadsDir, String(req.user.id), String(req.params.id));
      fs.mkdirSync(projectAssetDir, { recursive: true });
      cb(null, projectAssetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const base = path.basename(file.originalname || 'asset', ext).replace(/[^a-z0-9-_]/gi, '-').slice(0, 64);
      cb(null, `${Date.now()}-${base || 'asset'}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

app.post('/api/auth/register', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'User already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
    .run(email, passwordHash);

  const user = { id: result.lastInsertRowid, email };
  const token = signToken(user);
  setAuthCookie(res, token);
  return res.status(201).json({ user });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const user = db
    .prepare('SELECT id, email, password_hash FROM users WHERE email = ?')
    .get(email);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = signToken(user);
  setAuthCookie(res, token);
  return res.json({ user: { id: user.id, email: user.email } });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('auth_token');
  return res.json({ success: true });
});

app.get('/api/auth/me', authRequired, (req, res) => {
  const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }
  return res.json({ user });
});

app.post('/api/public/forms/contact', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim();
  const subject = String(req.body.subject || '').trim();
  const message = String(req.body.message || '').trim();
  const pageUrl = String(req.body.pageUrl || '').trim();

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required' });
  }

  const payload = {
    name,
    email,
    subject,
    message,
    pageUrl,
  };

  db.prepare('INSERT INTO form_submissions (type, payload_json) VALUES (?, ?)')
    .run('contact', JSON.stringify(payload));

  return res.status(201).json({ success: true, message: 'Thanks, your message has been sent.' });
});

app.post('/api/public/checkout', (req, res) => {
  const customerName = String(req.body.customerName || '').trim();
  const customerEmail = String(req.body.customerEmail || '').trim();
  const notes = String(req.body.notes || '').trim();
  const incomingItems = Array.isArray(req.body.items) ? req.body.items : [];

  if (!customerName || !customerEmail) {
    return res.status(400).json({ error: 'Customer name and email are required' });
  }

  if (!incomingItems.length) {
    return res.status(400).json({ error: 'Checkout cart is empty' });
  }

  const items = incomingItems
    .map((item) => {
      const id = String(item.id || '').trim() || `item-${Date.now()}`;
      const name = String(item.name || 'Product').trim();
      const qty = Math.max(1, Math.round(Number(item.qty) || 1));
      const priceCents = toMoneyCents(item.price);
      return { id, name, qty, priceCents };
    })
    .filter((item) => item.priceCents > 0);

  if (!items.length) {
    return res.status(400).json({ error: 'No valid purchasable items found' });
  }

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
  const totalCents = subtotalCents;

  const result = db.prepare(
    `INSERT INTO orders
      (customer_name, customer_email, items_json, subtotal_cents, total_cents, currency, status, notes)
     VALUES (?, ?, ?, ?, ?, 'USD', 'pending', ?)`
  ).run(
    customerName,
    customerEmail,
    JSON.stringify(items),
    subtotalCents,
    totalCents,
    notes
  );

  return res.status(201).json({
    success: true,
    orderId: result.lastInsertRowid,
    message: `Order #${result.lastInsertRowid} placed`,
    total: (totalCents / 100).toFixed(2),
    currency: 'USD',
  });
});

app.post('/api/public/checkout/session', async (req, res) => {
  if (!stripe) {
    return res.status(400).json({ error: 'Stripe is not configured on this server' });
  }

  const incomingItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (!incomingItems.length) {
    return res.status(400).json({ error: 'Checkout cart is empty' });
  }

  const items = incomingItems
    .map((item) => {
      const id = String(item.id || '').trim() || `item-${Date.now()}`;
      const name = String(item.name || 'Product').trim();
      const qty = Math.max(1, Math.round(Number(item.qty) || 1));
      const priceCents = toMoneyCents(item.price);
      return { id, name, qty, priceCents };
    })
    .filter((item) => item.priceCents > 0);

  if (!items.length) {
    return res.status(400).json({ error: 'No valid purchasable items found' });
  }

  const baseUrl =
    (process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

  const successUrl = `${baseUrl}/?checkout=success`;
  const cancelUrl = `${baseUrl}/?checkout=cancelled`;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
      line_items: items.map((item) => ({
        quantity: item.qty,
        price_data: {
          currency: 'usd',
          unit_amount: item.priceCents,
          product_data: {
            name: item.name,
            metadata: { productId: item.id },
          },
        },
      })),
    });

    return res.status(201).json({ success: true, checkoutUrl: session.url, sessionId: session.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Stripe checkout failed' });
  }
});

app.get('/api/admin/forms', authRequired, (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const forms = db
    .prepare(
      `SELECT id, type, payload_json AS payloadJson, created_at AS createdAt
       FROM form_submissions
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit)
    .map((row) => {
      let payload = {};
      try {
        payload = row.payloadJson ? JSON.parse(row.payloadJson) : {};
      } catch (_err) {
        payload = {};
      }
      return { ...row, payload };
    });

  return res.json({ forms });
});

app.get('/api/admin/orders', authRequired, (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const orders = db
    .prepare(
      `SELECT id, customer_name AS customerName, customer_email AS customerEmail,
              items_json AS itemsJson, subtotal_cents AS subtotalCents, total_cents AS totalCents,
              currency, status, notes, created_at AS createdAt
       FROM orders
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit)
    .map((row) => {
      let items = [];
      try {
        items = row.itemsJson ? JSON.parse(row.itemsJson) : [];
      } catch (_err) {
        items = [];
      }
      return { ...row, items };
    });

  return res.json({ orders });
});

app.patch('/api/admin/orders/:id', authRequired, (req, res) => {
  const validStatuses = new Set(['pending', 'paid', 'fulfilled', 'cancelled']);
  const nextStatus = String(req.body.status || '').trim().toLowerCase();
  if (!validStatuses.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid order status' });
  }

  const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found' });
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, req.params.id);
  return res.json({ success: true });
});

app.get('/api/projects', authRequired, (req, res) => {
  const projects = db
    .prepare(
      `SELECT id, name, created_at AS createdAt, updated_at AS updatedAt
       FROM projects
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(req.user.id);

  return res.json({ projects });
});

app.post('/api/projects', authRequired, (req, res) => {
  const name = String(req.body.name || 'Untitled Site').trim() || 'Untitled Site';

  const result = db
    .prepare(
      `INSERT INTO projects (user_id, name, data_json, html, css, updated_at)
       VALUES (?, ?, ?, '', '', CURRENT_TIMESTAMP)`
    )
    .run(req.user.id, name, '{}');

  const project = db
    .prepare(
      `SELECT id, name, data_json AS dataJson, html, css,
              created_at AS createdAt, updated_at AS updatedAt
       FROM projects
       WHERE id = ? AND user_id = ?`
    )
    .get(result.lastInsertRowid, req.user.id);

  return res.status(201).json({ project });
});

app.get('/api/projects/:id', authRequired, (req, res) => {
  const project = db
    .prepare(
      `SELECT id, name, data_json AS dataJson, html, css,
              created_at AS createdAt, updated_at AS updatedAt
       FROM projects
       WHERE id = ? AND user_id = ?`
    )
    .get(req.params.id, req.user.id);

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  return res.json({ project });
});

app.get('/api/templates', authRequired, (_req, res) => {
  const templates = [
    {
      id: 'landing',
      name: 'Landing Page',
      html: '<main><section><h1>Launch your product</h1><p>Describe your value proposition here.</p><button>Get Started</button></section></main>',
      css: 'main{font-family:Arial,sans-serif;padding:48px;}section{max-width:720px;margin:0 auto;}h1{font-size:46px;}button{background:#111827;color:#fff;border:0;padding:12px 20px;border-radius:8px;}',
    },
    {
      id: 'portfolio',
      name: 'Portfolio',
      html: '<main><h1>My Work</h1><section><article><h3>Project One</h3><p>Case study details.</p></article></section></main>',
      css: 'main{font-family:Georgia,serif;padding:40px;background:#f8fafc;}article{background:#fff;padding:18px;border:1px solid #e5e7eb;border-radius:10px;}',
    },
  ];
  return res.json({ templates });
});

app.post('/api/projects/:id/assets', authRequired, (req, res) => {
  const project = projectForUser(req.params.id, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Missing file' });
    }

    const src = `/uploads/${req.user.id}/${req.params.id}/${req.file.filename}`;
    return res.status(201).json({ asset: { src, name: req.file.originalname } });
  });
});

app.put('/api/projects/:id', authRequired, (req, res) => {
  const existing = db
    .prepare('SELECT id FROM projects WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const name = String(req.body.name || 'Untitled Site').trim() || 'Untitled Site';
  const dataJson = JSON.stringify(req.body.data || {});
  const html = String(req.body.html || '');
  const css = String(req.body.css || '');

  db.prepare(
    `UPDATE projects
     SET name = ?, data_json = ?, html = ?, css = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND user_id = ?`
  ).run(name, dataJson, html, css, req.params.id, req.user.id);

  const project = db
    .prepare(
      `SELECT id, name, data_json AS dataJson, html, css,
              created_at AS createdAt, updated_at AS updatedAt
       FROM projects
       WHERE id = ? AND user_id = ?`
    )
    .get(req.params.id, req.user.id);

  return res.json({ project });
});

app.post('/api/projects/:id/publish', authRequired, (req, res) => {
  const project = projectForUser(req.params.id, req.user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const pages = Array.isArray(req.body.pages) ? req.body.pages : [];
  const settings = req.body.settings && typeof req.body.settings === 'object' ? req.body.settings : {};
  const siteSettings = settings.site && typeof settings.site === 'object' ? settings.site : settings;
  const shopSettings = settings.shop && typeof settings.shop === 'object' ? settings.shop : {};
  if (!pages.length) {
    return res.status(400).json({ error: 'No page payload provided for publish' });
  }

  const projectPublishDir = path.join(publishedDir, String(req.user.id), String(req.params.id));
  fs.mkdirSync(projectPublishDir, { recursive: true });

  const usedSlugs = new Set();
  const publishedPages = pages.map((page, index) => {
    let slug = toSlug(page.slug || page.id || `page-${index + 1}`);
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${toSlug(page.slug || page.id || `page-${index + 1}`)}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);

    return {
      slug,
      name: String(page.name || slug),
      navLabel: String(page.navLabel || page.name || slug),
      navHidden: page.navHidden === true,
      metaTitle: String(page.metaTitle || page.name || slug),
      metaDescription: String(page.metaDescription || ''),
      html: String(page.html || ''),
      css: String(page.css || ''),
      fileName: index === 0 ? 'index.html' : `${slug}.html`,
    };
  });

  const navPages = publishedPages.filter((page) => !page.navHidden);
  const navMarkup = `<nav style="padding:16px;border-bottom:1px solid #e5e7eb;background:#ffffff;"><ul style="list-style:none;display:flex;gap:12px;flex-wrap:wrap;margin:0;padding:0;">${navPages
    .map((page) => `<li><a href="${page.fileName}" style="color:#1d4ed8;text-decoration:none;">${escapeHtml(page.navLabel)}</a></li>`)
    .join('')}</ul></nav>`;

  const urls = [];
  publishedPages.forEach((page) => {
    const pageId = page.slug;
    const pageTitle = page.metaTitle;
    const html = page.html;
    const css = page.css;
    const fileName = page.fileName;
    const outputFile = path.join(projectPublishDir, fileName);
    const metaDescriptionTag = page.metaDescription
      ? `<meta name="description" content="${escapeHtml(page.metaDescription)}" />`
      : '';
    const langRaw = String(siteSettings.siteLanguage || 'en').trim() || 'en';
    const lang = /^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(langRaw) ? langRaw : 'en';
    const faviconTag = siteSettings.faviconUrl
      ? `<link rel="icon" href="${escapeHtml(String(siteSettings.faviconUrl))}" />`
      : '';
    const analyticsId = String(siteSettings.analyticsId || '').trim();
    const currency = String(shopSettings.currency || 'USD').trim() || 'USD';
    const checkoutMode = String(shopSettings.checkoutMode || 'auto').trim() || 'auto';
    const cartBehavior = String(shopSettings.cartBehavior || 'persistent').trim() || 'persistent';
    const analyticsScript = analyticsId
      ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(analyticsId)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtml(analyticsId)}');</script>`
      : '';
    const outputHtml = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  ${metaDescriptionTag}
  ${faviconTag}
  <style>${css}</style>
  ${analyticsScript}
</head>
<body data-currency="${escapeHtml(currency)}" data-checkout-mode="${escapeHtml(checkoutMode)}" data-cart-behavior="${escapeHtml(cartBehavior)}">${navMarkup}${html}<script src="/js/site-runtime.js" defer></script></body>
</html>`;

    fs.writeFileSync(outputFile, outputHtml, 'utf8');
    urls.push({
      id: pageId,
      name: page.name,
      url: `/published/${req.user.id}/${req.params.id}/${fileName}`,
    });
  });

  const baseUrl =
    (process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const siteBase = `${baseUrl}/published/${req.user.id}/${req.params.id}`;
  const xmlItems = urls
    .map((entry) => `<url><loc>${escapeHtml(`${siteBase}/${entry.url.split('/').pop()}`)}</loc></url>`)
    .join('');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xmlItems}</urlset>`;
  fs.writeFileSync(path.join(projectPublishDir, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt = `User-agent: *\nAllow: /\nSitemap: ${siteBase}/sitemap.xml\n`;
  fs.writeFileSync(path.join(projectPublishDir, 'robots.txt'), robotsTxt, 'utf8');

  return res.json({
    indexUrl: urls[0].url,
    pages: urls,
    sitemapUrl: `/published/${req.user.id}/${req.params.id}/sitemap.xml`,
    robotsUrl: `/published/${req.user.id}/${req.params.id}/robots.txt`,
  });
});

app.get('/editor/:id', (_req, res) => {
  return res.sendFile(path.join(__dirname, 'public', 'editor.html'));
});

app.use((_req, res) => {
  return res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
});
