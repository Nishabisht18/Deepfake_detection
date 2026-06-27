const { spawn } = require('child_process');
const path = require('path');

const isImageMime = mime => /^image\//.test(mime);
const isVideoMime = mime => /^video\//.test(mime);
const isAudioMime = mime => /^audio\//.test(mime);

const executePython = (scriptPath, args = []) => new Promise((resolve, reject) => {
  const python = process.env.PYTHON_PATH || 'python';
  const proc = spawn(python, [scriptPath, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });

  let stdout = '';
  let stderr = '';

  proc.stdout.on('data', data => { stdout += data.toString(); });
  proc.stderr.on('data', data => { stderr += data.toString(); });

  proc.on('close', code => {
    if (code !== 0) {
      return reject(new Error(`Python failed (${code}): ${stderr}`));
    }
    try {
      resolve(JSON.parse(stdout));
    } catch (err) {
      reject(new Error(`Invalid JSON from Python: ${err.message}\n${stdout}`));
    }
  });
});

exports.runDetectionPipeline = async (filePath, mimeType) => {
  const baseDir = path.join(__dirname, '..', '..', 'ai_model');
  let script = null;
  let args = [filePath];

  if (isImageMime(mimeType)) {
    script = path.join(baseDir, 'image_detector', 'detect.py');
    args.push('--type', 'image');
  } else if (isVideoMime(mimeType)) {
    script = path.join(baseDir, 'video_detector', 'detect.py');
    args.push('--type', 'video');
  } else if (isAudioMime(mimeType)) {
    script = path.join(baseDir, 'audio_detector', 'detect.py');
    args.push('--type', 'audio');
  } else {
    throw new Error('Unsupported media type.');
  }

  const result = await executePython(script, args);
  return {
    fileType: result.fileType,
    result: result.result,
    confidenceScore: result.confidence_score,
    realProbability: result.real_probability,
    fakeProbability: result.fake_probability,
    model: result.model,
    analysisTime: result.analysis_time_ms,
    framesAnalyzed: result.frames_analyzed,
    signals: result.signals,
    heatmapPath: result.heatmap_path || null,
    recommendation: result.recommendation
  };
};
