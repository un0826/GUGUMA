const express = require('express');
const cors = require('cors');
require('dotenv').config();
const path = require('path');
const { existsSync, mkdirSync, readdirSync, cpSync } = require('fs');
const { mkdir, writeFile } = require('fs/promises');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');

const {
  getProfile,
  updateProfile,
  getArtItems,
  getArtItem,
  addArtItem,
  deleteArtItem,
  updateArtItem,
  getWorkItems,
  getWorkItemByCategory,
  updateWorkItem,
  verifyAdminPassword
} = require('./lib/store');

const app = express();
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

const PROJECT_DIR = __dirname;
const DIST_DIR = path.join(PROJECT_DIR, 'dist');
const PUBLIC_DIR = path.join(PROJECT_DIR, 'public');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(PROJECT_DIR, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const BUNDLED_UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const NOT_FOUND_HTML = path.join(DIST_DIR, '404.html');

if (!existsSync(DIST_DIR)) {
  console.warn(`[startup] Missing frontend dist directory: ${DIST_DIR}`);
}

if (!existsSync(DATA_DIR)) {
  mkdirSync(DATA_DIR, { recursive: true });
}

function seedUploadsDirectory() {
  mkdirSync(UPLOADS_DIR, { recursive: true });

  if (!existsSync(BUNDLED_UPLOADS_DIR)) {
    return;
  }

  const existingFiles = readdirSync(UPLOADS_DIR);
  if (existingFiles.length > 0) {
    return;
  }

  cpSync(BUNDLED_UPLOADS_DIR, UPLOADS_DIR, { recursive: true });
}

seedUploadsDirectory();

// 미들웨어 설정
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));

// Upload handler
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 20,
    fileSize: 20 * 1024 * 1024
  }
});

// API routes (frontend에서 기대하는 Next.js route handler와 동일한 path)
app.post('/api/admin/verify', (req, res) => {
  try {
    const { password } = req.body ?? {};
    if (verifyAdminPassword(password)) {
      return res.json({ success: true });
    }
    return res.status(401).json({ error: 'Invalid password' });
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/profile', (req, res) => {
  const profile = getProfile();
  res.json(profile);
});

app.put('/api/profile', (req, res) => {
  try {
    const { password, ...data } = req.body ?? {};
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const updated = updateProfile(data);
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/art', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const items = getArtItems(category);
  res.json(items);
});

app.post('/api/art', (req, res) => {
  try {
    const { password, ...data } = req.body ?? {};
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const newItem = addArtItem({
      title: data.title ?? '',
      description: data.description ?? '',
      images: Array.isArray(data.images) ? data.images : [],
      category: data.category ?? 'illustration'
    });
    return res.json(newItem);
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/art', (req, res) => {
  try {
    const { password, id, ...data } = req.body ?? {};
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!id) {
      return res.status(400).json({ error: 'ID is required' });
    }
    const updated = updateArtItem(id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Item not found' });
    }
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/art', (req, res) => {
  try {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    const { password } = req.body ?? {};

    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!id) {
      return res.status(400).json({ error: 'ID is required' });
    }

    const target = getArtItem(id);
    if (!target) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const deleted = deleteArtItem(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Item not found' });
    }

    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/works', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : null;
  if (category) {
    const item = getWorkItemByCategory(category);
    if (!item) {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.json(item);
  }

  return res.json(getWorkItems());
});

app.put('/api/works', (req, res) => {
  try {
    const { password, id, ...data } = req.body ?? {};
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const updated = updateWorkItem(id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Item not found' });
    }
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/upload', upload.array('files'), async (req, res) => {
  try {
    const password = req.body?.password;
    if (!verifyAdminPassword(password)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    await mkdir(UPLOADS_DIR, { recursive: true });

    const urls = [];
    for (const file of files) {
      const timestamp = Date.now();
      const randomStr = crypto.randomBytes(3).toString('hex');
      const filename = `${timestamp}-${randomStr}.webp`;
      const filepath = path.join(UPLOADS_DIR, filename);

      const convertedBuffer = await sharp(file.buffer).webp({ quality: 82 }).toBuffer();
      await writeFile(filepath, convertedBuffer);
      urls.push(`/uploads/${filename}`);
    }

    return res.json({ urls });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ error: 'Upload failed' });
  }
});

// API 404 and error handlers (ensure JSON, not HTML)
app.use('/api', (req, res) => {
  return res.status(404).json({ error: 'Not found' });
});

app.use('/api', (err, req, res, next) => {
  console.error('API error:', err);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(500).json({ error: 'Internal server error' });
});

// Static assets
app.use('/uploads', express.static(UPLOADS_DIR));

// Next export (App Router) sometimes requests __next.<route>.__PAGE__.txt
// while the exported output is stored as __next.<route>/__PAGE__.txt.
// Rewrite to the actual on-disk structure so prefetch/navigation doesn't 404.
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  const match = req.path.match(/^\/([^\/]+)\/(__next\.[^\/]+)\.__PAGE__\.txt$/);
  if (!match) {
    return next();
  }

  const [, routeSegment, nextDir] = match;
  const suffix = req.url.slice(req.path.length); // preserve query string
  req.url = `/${routeSegment}/${nextDir}/__PAGE__.txt${suffix}`;
  return next();
});
app.use(express.static(DIST_DIR));

function isAssetLikePath(requestPath) {
  // If a static asset is missing, do NOT return index.html.
  // Returning HTML for JS/CSS/image paths causes the app to appear stuck loading.
  if (requestPath.startsWith('/_next/')) return true;
  if (requestPath.startsWith('/images/')) return true;
  if (requestPath.startsWith('/uploads/')) return true;

  // Common top-level assets
  if (requestPath === '/favicon.ico') return true;
  if (requestPath === '/robots.txt') return true;
  if (requestPath === '/sitemap.xml') return true;
  if (requestPath === '/manifest.json') return true;

  // Any path with a file extension is treated as an asset (e.g. .js, .css, .png, .svg, .map)
  return path.posix.extname(requestPath) !== '';
}

function resolveExportedHtmlPath(requestPath) {
  // Map /profile or /profile/ to dist/profile/index.html, etc.
  // Use a safe resolve to prevent path traversal.
  const candidate = path.resolve(DIST_DIR, `.${requestPath}`, 'index.html');
  const distRoot = path.resolve(DIST_DIR);

  const inDist =
    candidate === path.join(distRoot, 'index.html') ||
    candidate.startsWith(distRoot + path.sep);

  return inDist ? candidate : null;
}

// Frontend routing (Next export)
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  if (req.path.startsWith('/api')) {
    return next();
  }

  if (isAssetLikePath(req.path)) {
    // Let this fall through as a real 404 so missing assets are visible.
    return res.status(404).end();
  }

  const htmlPath = resolveExportedHtmlPath(req.path);
  if (htmlPath && existsSync(htmlPath)) {
    return res.sendFile(htmlPath);
  }

  if (existsSync(NOT_FOUND_HTML)) {
    return res.status(404).sendFile(NOT_FOUND_HTML);
  }

  return res.status(404).send('Not found');
});

// 서버 실행
const server = app.listen(PORT, HOST, () => {
  const externalUrl = process.env.RENDER_EXTERNAL_URL || `http://${HOST}:${PORT}`;
  console.log(`Server is running on ${HOST}:${PORT}`);
  console.log(`Public URL: ${externalUrl}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Close the running server or start with a different PORT.`);
    console.error(`Windows quick fix: netstat -ano | findstr :${PORT} -> taskkill /PID <PID> /F`);
    process.exit(1);
  }

  console.error('Failed to start server:', error);
  process.exit(1);
});
