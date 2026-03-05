const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const multer = require('multer');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('Missing JWT_SECRET. Add it to your environment variables.');
}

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
    const outputHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  ${metaDescriptionTag}
  <style>${css}</style>
</head>
<body>${navMarkup}${html}</body>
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
