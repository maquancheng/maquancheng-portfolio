const express = require('express');
const multer = require('multer');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'portfolio.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({ projects: [] }, null, 2));

const safeName = (name) => name.normalize('NFKC').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '');
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName(file.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024, files: 30 } });

app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

function requireAdmin(req, res, next) {
  if (!ADMIN_PASSWORD) return res.status(503).send('管理功能未配置密码。');
  const authorization = req.headers.authorization || '';
  const encoded = authorization.startsWith('Basic ') ? authorization.slice(6) : '';
  let password = '';
  try { password = Buffer.from(encoded, 'base64').toString('utf8').split(':').slice(1).join(':'); } catch {}
  const expected = Buffer.from(ADMIN_PASSWORD);
  const actual = Buffer.from(password);
  if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) return next();
  res.set('WWW-Authenticate', 'Basic realm="Portfolio Admin"');
  return res.status(401).send('需要管理员密码。');
}

app.use('/admin.html', requireAdmin);
app.use('/api/projects', (req, res, next) => req.method === 'GET' ? next() : requireAdmin(req, res, next));
app.use(express.static(ROOT, { extensions: ['html'] }));

const readData = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const writeData = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
const humanize = (filename) => path.parse(filename).name
  .replace(/^\d{8,}[-_]?/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
const kindOf = (mimetype) => mimetype.startsWith('image/') ? 'image' : mimetype.startsWith('video/') ? 'video' : mimetype === 'application/pdf' ? 'pdf' : 'file';

app.get('/api/portfolio', (_, res) => res.json(readData()));
app.get('/health', (_, res) => res.status(200).json({ status: 'ok' }));

app.post('/api/projects', upload.array('files', 30), (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: '请至少上传一个素材文件。' });
  const firstName = humanize(req.files[0].originalname) || '未命名项目';
  const assets = req.files.map((file) => ({
    name: file.originalname,
    url: `/uploads/${encodeURIComponent(file.filename)}`,
    kind: kindOf(file.mimetype),
    mimetype: file.mimetype,
    size: file.size
  })).sort((a, b) => ({ image: 0, video: 1, pdf: 2, file: 3 }[a.kind] - ({ image: 0, video: 1, pdf: 2, file: 3 }[b.kind])));
  const project = {
    id: crypto.randomUUID(),
    title: req.body.title?.trim() || firstName,
    category: req.body.category?.trim() || inferCategory(assets),
    summary: req.body.summary?.trim() || inferSummary(assets),
    role: req.body.role?.trim() || '项目策划 · 设计与实现',
    year: req.body.year?.trim() || String(new Date().getFullYear()),
    assets,
    createdAt: new Date().toISOString()
  };
  const data = readData();
  data.projects.unshift(project);
  writeData(data);
  res.status(201).json(project);
});

app.patch('/api/projects/:id', (req, res) => {
  const data = readData();
  const project = data.projects.find((item) => item.id === req.params.id);
  if (!project) return res.status(404).json({ error: '项目不存在。' });
  ['title', 'category', 'summary', 'role', 'year'].forEach((key) => {
    if (typeof req.body[key] === 'string') project[key] = req.body[key].trim();
  });
  writeData(data);
  res.json(project);
});

app.delete('/api/projects/:id', (req, res) => {
  const data = readData();
  const index = data.projects.findIndex((item) => item.id === req.params.id);
  if (index < 0) return res.status(404).json({ error: '项目不存在。' });
  const [project] = data.projects.splice(index, 1);
  project.assets.forEach((asset) => {
    const target = path.join(UPLOAD_DIR, decodeURIComponent(path.basename(asset.url)));
    if (fs.existsSync(target)) fs.unlinkSync(target);
  });
  writeData(data);
  res.status(204).end();
});

app.get('/api/qr', async (req, res) => {
  const url = req.query.url || `${req.protocol}://${req.get('host')}/`;
  try {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#171714', light: '#ffffff' } });
    res.type('image/svg+xml').send(svg);
  } catch { res.status(500).send('QR generation failed'); }
});

function inferCategory(assets) {
  if (assets.some((a) => a.kind === 'video')) return '动态影像 / 综合项目';
  if (assets.some((a) => a.kind === 'pdf')) return '案例研究 / 文档';
  return assets.length > 4 ? '视觉设计 / 系列作品' : '设计项目';
}
function inferSummary(assets) {
  const counts = assets.reduce((acc, a) => ((acc[a.kind] = (acc[a.kind] || 0) + 1), acc), {});
  const labels = { image: '张图片', video: '个视频', pdf: '份 PDF', file: '个附件' };
  const list = Object.entries(counts).map(([key, value]) => `${value}${labels[key]}`).join('、');
  return `本项目包含 ${list}。素材已按适合网页浏览的顺序自动整理，可在管理页继续完善项目背景、过程与成果。`;
}

app.listen(PORT, () => console.log(`Portfolio running at http://localhost:${PORT}`));
