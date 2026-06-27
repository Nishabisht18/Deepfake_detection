const mongoose = require('mongoose');

const DetectionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileName: { type: String, required: true },
  originalName: { type: String, required: true },
  fileType: { type: String, enum: ['image', 'video', 'audio'], required: true },
  filePath: { type: String, required: true },
  fileSize: { type: Number, required: true },
  mimeType: { type: String, required: true },
  result: { type: String, enum: ['REAL', 'FAKE', 'UNCERTAIN'], required: true },
  confidenceScore: { type: Number, min: 0, max: 100, required: true },
  realProbability: { type: Number, min: 0, max: 100 },
  fakeProbability: { type: Number, min: 0, max: 100 },
  model: { type: String, default: 'EfficientNet-B4' },
  analysisTime: { type: Number, default: 0 },
  framesAnalyzed: { type: Number, default: 1 },
  signals: [{
    name: { type: String },
    severity: { type: String, enum: ['low', 'medium', 'high'] },
    description: { type: String },
    score: { type: Number }
  }],
  heatmapPath: { type: String, default: null },
  suspiciousRegions: [{ x: Number, y: Number, w: Number, h: Number, label: String }],
  recommendation: { type: String },
  reportPath: { type: String, default: null },
  uploadedAt: { type: Date, default: Date.now },
  processedAt: { type: Date, default: null }
});

DetectionSchema.index({ userId: 1, uploadedAt: -1 });
DetectionSchema.index({ result: 1 });
DetectionSchema.index({ fileType: 1 });

module.exports = mongoose.model('Detection', DetectionSchema);
