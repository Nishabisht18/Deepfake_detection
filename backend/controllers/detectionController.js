const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Detection = require('../models/detection');
const User = require('../models/user');
const { runDetectionPipeline } = require('../services/aiService');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${timestamp}_${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|bmp|mp4|mov|avi|mkv|mp3|wav|flac|ogg|m4a/;
    if (!allowed.test(file.mimetype.toLowerCase())) {
      return cb(new Error('Unsupported file type.'));
    }
    cb(null, true);
  }
}).single('media');

exports.upload = upload;

exports.detectMedia = async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded.' });

    const result = await runDetectionPipeline(file.path, file.mimetype);
    const detection = await Detection.create({
      userId: req.user.id,
      fileName: file.filename,
      originalName: file.originalname,
      fileType: result.fileType,
      filePath: file.path,
      fileSize: file.size,
      mimeType: file.mimetype,
      result: result.result,
      confidenceScore: result.confidenceScore,
      realProbability: result.realProbability,
      fakeProbability: result.fakeProbability,
      model: result.model,
      analysisTime: result.analysisTime,
      framesAnalyzed: result.framesAnalyzed,
      signals: result.signals,
      heatmapPath: result.heatmapPath,
      recommendation: result.recommendation,
      processedAt: new Date()
    });

    await User.findByIdAndUpdate(req.user.id, { $inc: { scanCount: 1 } });
    res.json({ detection });
  } catch (err) {
    res.status(500).json({ error: 'Detection failed.', details: err.message });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const detections = await Detection.find({ userId: req.user.id })
      .sort({ uploadedAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit, 10));
    const total = await Detection.countDocuments({ userId: req.user.id });
    res.json({ detections, total });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history.' });
  }
};

exports.getDetection = async (req, res) => {
  try {
    const detection = await Detection.findOne({ _id: req.params.id, userId: req.user.id });
    if (!detection) return res.status(404).json({ error: 'Detection not found.' });
    res.json({ detection });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch detection.' });
  }
};

exports.deleteDetection = async (req, res) => {
  try {
    const detection = await Detection.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!detection) return res.status(404).json({ error: 'Detection not found.' });
    if (fs.existsSync(detection.filePath)) fs.unlinkSync(detection.filePath);
    res.json({ message: 'Detection deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete detection.' });
  }
};
