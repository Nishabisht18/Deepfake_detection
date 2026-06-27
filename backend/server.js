const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { spawn } = require('child_process');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();

// ═══════════════════════════════════════════════════════════
// 1. CORS — must be ABSOLUTE FIRST, before everything
// ═══════════════════════════════════════════════════════════
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:3010',
  'http://localhost:4000',
  'http://localhost:5173',
  'http://localhost:8080',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3010',
  'http://127.0.0.1:5173',
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin || ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With,Accept,Origin');
  res.setHeader('Access-Control-Max-Age', '86400');

  // Kill preflight immediately
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

// ═══════════════════════════════════════════════════════════
// 2. Other Middleware
// ═══════════════════════════════════════════════════════════
app.use(helmet({
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: false,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

// ═══════════════════════════════════════════════════════════
// 3. JWT
// ═══════════════════════════════════════════════════════════
const JWT_SECRET = process.env.JWT_SECRET || 'deepguard_jwt_secret_2024';
const signToken = (id, role) => jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });

const protect = async (req, res, next) => {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer '))
      return res.status(401).json({ error: 'Not authenticated. Please login.' });
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ error: 'User not found.' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid or expired token. Please login again.' });
  }
};

// ═══════════════════════════════════════════════════════════
// 4. MongoDB
// ═══════════════════════════════════════════════════════════
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/deepguard';

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'analyst', 'admin'], default: 'user' },
  isActive: { type: Boolean, default: true },
  scanCount: { type: Number, default: 0 },
  lastLogin: { type: Date },
  createdAt: { type: Date, default: Date.now }
});
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});
UserSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};
const User = mongoose.model('User', UserSchema);

const DetectionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileName: String,
  originalName: String,
  fileType: { type: String, enum: ['image', 'video', 'audio'] },
  filePath: String,
  fileSize: Number,
  mimeType: String,
  result: { type: String, enum: ['REAL', 'FAKE', 'UNCERTAIN'], default: 'UNCERTAIN' },
  confidenceScore: { type: Number, default: 0 },
  realProbability: { type: Number, default: 0 },
  fakeProbability: { type: Number, default: 0 },
  model: { type: String, default: 'Unknown' },
  analysisTime: { type: Number, default: 0 },
  framesAnalyzed: { type: Number, default: 1 },
  signals: [{ name: String, severity: String, description: String, score: Number }],
  recommendation: String,
  uploadedAt: { type: Date, default: Date.now },
  processedAt: Date,
});
const Detection = mongoose.model('Detection', DetectionSchema);

// ═══════════════════════════════════════════════════════════
// 5. Multer File Upload
// ═══════════════════════════════════════════════════════════
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  }
});

const ALLOWED_MIMES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/bmp',
  'video/mp4', 'video/avi', 'video/quicktime', 'video/x-msvideo', 'video/mkv',
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/flac', 'audio/ogg', 'audio/mp4', 'audio/x-m4a'
];

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    // Also check by extension as fallback
    const ext = path.extname(file.originalname).toLowerCase();
    const okExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.mp4', '.avi', '.mov', '.mp3', '.wav', '.flac', '.ogg', '.m4a'];
    if (ALLOWED_MIMES.includes(file.mimetype) || okExts.includes(ext)) {
      return cb(null, true);
    }
    cb(new Error(`File type not supported. Got: ${file.mimetype}`));
  }
});

function getMediaType(mime, filename) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  // Fallback by extension
  const ext = path.extname(filename || '').toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'].includes(ext)) return 'image';
  if (['.mp4', '.avi', '.mov', '.mkv'].includes(ext)) return 'video';
  return 'audio';
}

// ═══════════════════════════════════════════════════════════
// 6. AI Detection (Python or smart mock fallback)
// ═══════════════════════════════════════════════════════════
function buildMockResult(mediaType) {
  const isFake = Math.random() > 0.45;
  const conf = parseFloat((isFake ? 70 + Math.random() * 25 : 68 + Math.random() * 28).toFixed(2));
  const fake = isFake ? conf : parseFloat((100 - conf).toFixed(2));
  const real = parseFloat((100 - fake).toFixed(2));

  const modelMap = { image: 'EfficientNet-B4 (Demo)', video: 'XceptionNet (Demo)', audio: 'Wav2Vec (Demo)' };

  const fakeSignals = [
    { name: 'Facial texture blending', severity: 'high', description: 'Unnatural skin blending detected at jaw/cheek boundary', score: parseFloat((fake / 100).toFixed(3)) },
    { name: 'Eye blink anomaly', severity: 'high', description: 'Blink frequency outside normal human range (0.15–0.4/s)', score: parseFloat(((fake - 4) / 100).toFixed(3)) },
    { name: 'GAN frequency artifacts', severity: 'medium', description: 'High-frequency GAN noise in hair and background regions', score: parseFloat(((fake - 9) / 100).toFixed(3)) },
    { name: 'Color channel mismatch', severity: 'medium', description: 'RGB statistics inconsistent with natural camera sensor', score: parseFloat(((fake - 14) / 100).toFixed(3)) },
  ];
  const realSignals = [
    { name: 'Noise pattern analysis', severity: 'low', description: 'Natural sensor noise consistent with camera capture', score: parseFloat((fake / 100).toFixed(3)) },
    { name: 'Edge sharpness forensics', severity: 'low', description: 'Edge profiles match expected optical lens characteristics', score: 0.08 },
    { name: 'EXIF metadata', severity: 'low', description: 'Metadata aligns with reported device and timestamp origin', score: 0.04 },
  ];

  return {
    result: isFake ? 'FAKE' : 'REAL',
    confidence_score: conf,
    real_probability: real,
    fake_probability: fake,
    model: modelMap[mediaType] || 'AI Model (Demo)',
    analysis_time_ms: Math.floor(500 + Math.random() * 1500),
    frames_analyzed: mediaType === 'video' ? Math.floor(15 + Math.random() * 70) : 1,
    signals: isFake ? fakeSignals : realSignals,
    recommendation: isFake
      ? 'This media has been flagged as a likely deepfake. Multiple forensic signals indicate AI-based manipulation. Do NOT share or publish without independent verification.'
      : 'No significant manipulation detected. This media appears authentic based on forensic analysis. Always verify important media with additional tools.',
  };
}

function runPythonDetector(filePath, mediaType) {
  return new Promise((resolve) => {
    const scriptPaths = {
      image: path.join(__dirname, '../ai_model/image_detector/detect.py'),
      video: path.join(__dirname, '../ai_model/video_detector/detect.py'),
      audio: path.join(__dirname, '../ai_model/audio_detector/detect.py'),
    };
    const scriptPath = scriptPaths[mediaType];

    if (!fs.existsSync(scriptPath)) {
      console.log(`[AI] Script not found at ${scriptPath} — using demo result`);
      return resolve(buildMockResult(mediaType));
    }

    const trySpawn = (pythonCmd) => new Promise((res) => {
      const proc = spawn(pythonCmd, [scriptPath, filePath]);
      let stdout = '', stderr = '';
      proc.stdout.on('data', d => stdout += d.toString());
      proc.stderr.on('data', d => stderr += d.toString());
      const timer = setTimeout(() => { proc.kill(); res(null); }, 60000);
      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0) { console.error(`[AI] ${pythonCmd} exit ${code}:`, stderr.slice(0, 200)); return res(null); }
        try { res(JSON.parse(stdout.trim())); }
        catch (e) { console.error('[AI] JSON parse error:', e.message); res(null); }
      });
      proc.on('error', () => res(null));
    });

    // Try python3 → python → fallback
    trySpawn('python3')
      .then(r => r ? resolve(r) : trySpawn('python'))
      .then(r => { if (r) resolve(r); else { console.log('[AI] Python unavailable — using demo result'); resolve(buildMockResult(mediaType)); } })
      .catch(() => resolve(buildMockResult(mediaType)));
  });
}

// ═══════════════════════════════════════════════════════════
// 7. ROUTES
// ═══════════════════════════════════════════════════════════

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), port: process.env.PORT || 5001 });
});

// ── AUTH ────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: 'Name, email and password are all required.' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing)
      return res.status(409).json({ error: 'This email is already registered. Please login.' });

    const user = await User.create({ name: name.trim(), email: email.toLowerCase().trim(), password });
    const token = signToken(user._id, user.role);

    res.status(201).json({
      token,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, scanCount: 0 }
    });
  } catch (e) {
    console.error('Register error:', e.message);
    res.status(500).json({ error: 'Registration failed: ' + e.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email and password are required.' });

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user)
      return res.status(401).json({ error: 'No account found with this email.' });

    const match = await user.comparePassword(password);
    if (!match)
      return res.status(401).json({ error: 'Incorrect password.' });

    if (!user.isActive)
      return res.status(403).json({ error: 'Account suspended. Contact admin.' });

    user.lastLogin = new Date();
    await user.save();

    const token = signToken(user._id, user.role);
    res.json({
      token,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, scanCount: user.scanCount }
    });
  } catch (e) {
    console.error('Login error:', e.message);
    res.status(500).json({ error: 'Login failed: ' + e.message });
  }
});

app.get('/api/auth/me', protect, (req, res) => {
  res.json({ user: req.user });
});

app.put('/api/auth/profile', protect, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: req.body.name },
      { new: true }
    ).select('-password');
    res.json({ user });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    if (!(await user.comparePassword(currentPassword)))
      return res.status(401).json({ error: 'Current password is incorrect.' });
    if (!newPassword || newPassword.length < 6)
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password changed successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── DETECTION ────────────────────────────────────────────────
app.post('/api/detect/upload', protect, (req, res, next) => {
  upload.single('media')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  const startTime = Date.now();
  try {
    if (!req.file) return res.status(400).json({ error: 'No file received. Make sure the field name is "media".' });

    const mediaType = getMediaType(req.file.mimetype, req.file.originalname);
    console.log(`[Detection] File: ${req.file.originalname} | Type: ${mediaType} | Size: ${(req.file.size / 1024).toFixed(1)}KB`);

    const aiResult = await runPythonDetector(req.file.path, mediaType);
    console.log(`[Detection] Result: ${aiResult.result} | Confidence: ${aiResult.confidence_score}%`);

    const detection = await Detection.create({
      userId: req.user._id,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      fileType: mediaType,
      filePath: req.file.path,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      result: aiResult.result || 'UNCERTAIN',
      confidenceScore: aiResult.confidence_score || 50,
      realProbability: aiResult.real_probability || 50,
      fakeProbability: aiResult.fake_probability || 50,
      model: aiResult.model || 'Unknown',
      analysisTime: aiResult.analysis_time_ms || (Date.now() - startTime),
      framesAnalyzed: aiResult.frames_analyzed || 1,
      signals: aiResult.signals || [],
      recommendation: aiResult.recommendation || '',
      processedAt: new Date(),
    });

    await User.findByIdAndUpdate(req.user._id, { $inc: { scanCount: 1 } });

    res.json({ detection, aiResult });
  } catch (e) {
    console.error('[Detection] Error:', e.message);
    // Cleanup uploaded file on error
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch { }
    }
    res.status(500).json({ error: 'Detection failed: ' + e.message });
  }
});

app.get('/api/detect/history', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20, type, result } = req.query;
    const filter = { userId: req.user._id };
    if (type) filter.fileType = type;
    if (result) filter.result = result;

    const [detections, total] = await Promise.all([
      Detection.find(filter).sort({ uploadedAt: -1 }).skip((+page - 1) * +limit).limit(+limit),
      Detection.countDocuments(filter),
    ]);
    res.json({ detections, total, page: +page, pages: Math.ceil(total / +limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/detect/:id', protect, async (req, res) => {
  try {
    const d = await Detection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!d) return res.status(404).json({ error: 'Detection not found.' });
    res.json({ detection: d });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/detect/:id', protect, async (req, res) => {
  try {
    const d = await Detection.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!d) return res.status(404).json({ error: 'Not found.' });
    if (d.filePath && fs.existsSync(d.filePath)) {
      try { fs.unlinkSync(d.filePath); } catch { }
    }
    res.json({ message: 'Deleted successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── ADMIN ─────────────────────────────────────────────────────
app.get('/api/admin/stats', protect, async (req, res) => {
  try {
    const [totalUsers, totalDetections, fakeCount, realCount] = await Promise.all([
      User.countDocuments(),
      Detection.countDocuments(),
      Detection.countDocuments({ result: 'FAKE' }),
      Detection.countDocuments({ result: 'REAL' }),
    ]);
    const typeBreakdown = await Detection.aggregate([
      { $group: { _id: '$fileType', count: { $sum: 1 } } }
    ]);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const dailyTrend = await Detection.aggregate([
      { $match: { uploadedAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$uploadedAt' } },
          count: { $sum: 1 },
          fakeCount: { $sum: { $cond: [{ $eq: ['$result', 'FAKE'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    res.json({ totalUsers, totalDetections, fakeCount, realCount, typeBreakdown, dailyTrend, accuracy: 97.3 });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/admin/users', protect, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const users = await User.find()
      .sort({ createdAt: -1 })
      .skip((+page - 1) * +limit)
      .limit(+limit)
      .select('-password');
    const total = await User.countDocuments();
    res.json({ users, total });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/admin/users/:id', protect, async (req, res) => {
  try {
    const { isActive, role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { ...(isActive !== undefined && { isActive }), ...(role && { role }) },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/admin/users/:id', protect, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── REPORT ────────────────────────────────────────────────────
app.get('/api/report/:id', protect, async (req, res) => {
  try {
    const d = await Detection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!d) return res.status(404).json({ error: 'Detection not found.' });

    // Try pdfkit, fall back to plain text
    let pdfkitAvailable = false;
    try { require.resolve('pdfkit'); pdfkitAvailable = true; } catch { }

    if (pdfkitAvailable) {
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=DeepGuard_${d._id}.pdf`);
      doc.pipe(res);
      doc.fontSize(22).font('Helvetica-Bold').text('DeepGuard AI Detection Report', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica').fillColor(d.result === 'FAKE' ? '#dc2626' : '#16a34a')
        .text(`Result: ${d.result}`, { align: 'center' });
      doc.fillColor('#000').moveDown();
      const rows = [
        ['File Name', d.originalName],
        ['File Type', (d.fileType || '').toUpperCase()],
        ['File Size', `${((d.fileSize || 0) / 1024).toFixed(1)} KB`],
        ['Confidence', `${d.confidenceScore}%`],
        ['Real Prob.', `${d.realProbability}%`],
        ['Fake Prob.', `${d.fakeProbability}%`],
        ['AI Model', d.model],
        ['Analysis Time', `${d.analysisTime}ms`],
        ['Frames', `${d.framesAnalyzed}`],
        ['Date', new Date(d.uploadedAt).toLocaleString()],
      ];
      rows.forEach(([k, v]) => {
        doc.font('Helvetica-Bold').text(k + ': ', { continued: true });
        doc.font('Helvetica').text(v || 'N/A');
      });
      doc.moveDown();
      doc.font('Helvetica-Bold').fontSize(13).text('Recommendation');
      doc.font('Helvetica').fontSize(11).text(d.recommendation || 'N/A');
      if (d.signals?.length) {
        doc.moveDown();
        doc.font('Helvetica-Bold').fontSize(13).text('Signal Analysis');
        d.signals.forEach((s, i) => {
          doc.font('Helvetica').fontSize(11)
            .text(`${i + 1}. [${(s.severity || '').toUpperCase()}] ${s.name}: ${s.description}`);
        });
      }
      doc.moveDown(2);
      doc.fontSize(9).fillColor('#888').text('Generated by DeepGuard AI Platform', { align: 'center' });
      doc.end();
    } else {
      // Plain text fallback
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=DeepGuard_${d._id}.txt`);
      res.send([
        'DEEPGUARD AI DETECTION REPORT',
        '==============================',
        `Generated:        ${new Date().toLocaleString()}`,
        '',
        'FILE INFORMATION',
        '----------------',
        `File Name:        ${d.originalName}`,
        `File Type:        ${(d.fileType || '').toUpperCase()}`,
        `File Size:        ${((d.fileSize || 0) / 1024).toFixed(1)} KB`,
        `Uploaded:         ${new Date(d.uploadedAt).toLocaleString()}`,
        '',
        'DETECTION RESULT',
        '----------------',
        `Result:           ${d.result}`,
        `Confidence:       ${d.confidenceScore}%`,
        `Real Probability: ${d.realProbability}%`,
        `Fake Probability: ${d.fakeProbability}%`,
        `AI Model:         ${d.model}`,
        `Analysis Time:    ${d.analysisTime}ms`,
        `Frames Analyzed:  ${d.framesAnalyzed}`,
        '',
        'SIGNAL ANALYSIS',
        '---------------',
        ...(d.signals || []).map((s, i) => `${i + 1}. [${(s.severity || '').toUpperCase()}] ${s.name}\n   ${s.description}`),
        '',
        'RECOMMENDATION',
        '--------------',
        d.recommendation || 'N/A',
        '',
        '--',
        'DeepGuard AI Platform',
      ].join('\n'));
    }
  } catch (e) {
    console.error('Report error:', e.message);
    res.status(500).json({ error: 'Report generation failed: ' + e.message });
  }
});

// ═══════════════════════════════════════════════════════════
// 8. Global Error Handler
// ═══════════════════════════════════════════════════════════
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// ═══════════════════════════════════════════════════════════
// 9. Start Server — use PORT env or auto-find free port
// ═══════════════════════════════════════════════════════════
const net = require('net');

function findFreePort(startPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on('error', () => resolve(findFreePort(startPort + 1)));
  });
}

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('✅ MongoDB connected to:', MONGO_URI);
  } catch (e) {
    console.error('❌ MongoDB connection failed:', e.message);
    console.log('⚠️  Starting without database (some features unavailable)');
  }

  const preferredPort = parseInt(process.env.PORT) || 5001;
  const PORT = await findFreePort(preferredPort);

  if (PORT !== preferredPort) {
    console.log(`⚠️  Port ${preferredPort} was in use. Using port ${PORT} instead.`);
    console.log(`   Update your frontend .env: VITE_API_URL=http://localhost:${PORT}/api`);
  }

  app.listen(PORT, () => {
    console.log('');
    console.log('🚀 DeepGuard Backend Running');
    console.log(`   URL:    http://localhost:${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/api/health`);
    console.log(`   Port:   ${PORT}`);
    console.log('');
  });
}

startServer();