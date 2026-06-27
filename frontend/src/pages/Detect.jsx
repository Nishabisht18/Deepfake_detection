import { useState, useRef } from 'react';
import { detectAPI, reportAPI } from '../services/api';
import Layout from '../components/Layout';

const ACCEPTED = {
  image: '.jpg,.jpeg,.png,.webp,.gif,.bmp',
  video: '.mp4,.avi,.mov,.mkv',
  audio: '.mp3,.wav,.flac,.ogg,.m4a'
};

export default function DetectPage() {
  const [mediaType, setMediaType] = useState('image');
  const [file, setFile] = useState(null);
  const [detecting, setDetecting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  const handleFile = f => {
    if (f && f.size <= 100 * 1024 * 1024) {
      setFile(f);
      setResult(null);
      setError('');
    } else if (f) {
      setError('File too large. Maximum size is 100MB.');
    }
  };

  const handleDrop = e => {
    e.preventDefault();
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  };

  const analyze = async () => {
    if (!file) { setError('Please select a file first.'); return; }
    setDetecting(true);
    setError('');

    const formData = new FormData();
    formData.append('media', file);

    try {
      const res = await detectAPI.upload(formData, progressEvent => {
        const percentage = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        console.log('Upload progress:', percentage);
      });
      setResult(res.data.detection);
    } catch (err) {
      setError(err.response?.data?.error || 'Analysis failed. Please try again.');
    } finally {
      setDetecting(false);
    }
  };

  return (
    <Layout title="Detect Media">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-3xl p-6">
            <h3 className="text-slate-900 font-semibold mb-4">Upload Media</h3>
            <div className="flex gap-2 mb-4">
              {['image', 'video', 'audio'].map(t => (
                <button key={t} onClick={() => { setMediaType(t); setFile(null); setResult(null); }}
                  className={`flex-1 py-2 rounded-2xl text-sm font-medium transition-colors ${mediaType === t ? 'bg-primary text-white' : 'bg-gray-100 text-slate-700 hover:bg-gray-200'}`}>
                  {t === 'image' ? '🖼 Image' : t === 'video' ? '🎬 Video' : '🎵 Audio'}
                </button>
              ))}
            </div>
            <div onDrop={handleDrop} onDragOver={e => e.preventDefault()} onClick={() => fileInput.current?.click()}
              className="border-2 border-dashed border-gray-200 hover:border-primary rounded-3xl p-8 text-center cursor-pointer transition-colors">
              <div className="text-4xl mb-3">{mediaType === 'image' ? '🖼️' : mediaType === 'video' ? '🎬' : '🎵'}</div>
              <div className="text-slate-900 font-medium">Drop file here or click to browse</div>
              <div className="text-slate-500 text-sm mt-1">Max 100MB</div>
              <div className="flex gap-2 justify-center mt-3 flex-wrap">
                {ACCEPTED[mediaType].split(',').map(ext => (
                  <span key={ext} className="bg-gray-100 text-slate-600 text-xs px-2 py-1 rounded-full">{ext.replace('.', '').toUpperCase()}</span>
                ))}
              </div>
            </div>
            <input ref={fileInput} type="file" accept={ACCEPTED[mediaType]} className="hidden" onChange={e => handleFile(e.target.files[0])} />
            {file && (
              <div className="mt-3 bg-gray-50 border border-gray-200 rounded-2xl p-3 flex items-center gap-3">
                <span className="text-2xl">{mediaType === 'image' ? '🖼️' : mediaType === 'video' ? '🎬' : '🎵'}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-slate-900 text-sm truncate">{file.name}</div>
                  <div className="text-slate-500 text-xs">{(file.size / 1024).toFixed(1)} KB</div>
                </div>
                <button onClick={() => { setFile(null); setResult(null); }} className="text-slate-500 hover:text-slate-700">✕</button>
              </div>
            )}
            {error && <div className="mt-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-2xl p-3 text-sm">{error}</div>}
            {detecting && (
              <div className="mt-3">
                <div className="text-slate-500 text-sm mb-2">Analyzing with AI...</div>
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full animate-pulse" style={{ width: '60%' }}></div>
                </div>
              </div>
            )}
            <button onClick={analyze} disabled={detecting || !file}
              className="w-full mt-4 bg-primary hover:opacity-95 disabled:opacity-50 text-white font-semibold py-3 rounded-2xl transition-colors">
              {detecting ? '⏳ Analyzing...' : '🚀 Analyze for Deepfakes'}
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-3xl p-6">
            <h3 className="text-slate-900 font-semibold mb-4">Detection Pipeline</h3>
            <div className="space-y-3">
              {[
                { icon: '📥', label: 'Input', desc: 'Preprocessing & normalization' },
                { icon: '🧠', label: 'Feature Extraction', desc: 'CNN feature learning' },
                { icon: '🔗', label: 'Dense Layers', desc: '512 → 256 → 64 neurons' },
                { icon: '🎯', label: 'Output', desc: 'Real vs Fake probability' }
              ].map(step => (
                <div key={step.label} className="flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-2xl p-3">
                  <span>{step.icon}</span>
                  <div>
                    <div className="text-slate-900 text-sm font-medium">{step.label}</div>
                    <div className="text-slate-500 text-xs">{step.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          {!result ? (
            <div className="bg-white border border-gray-200 rounded-3xl p-6 min-h-[30rem] flex flex-col items-center justify-center text-center">
              <div className="text-5xl mb-4">🛡️</div>
              <div className="text-slate-900 font-semibold">Ready to Analyze</div>
              <div className="text-slate-500 text-sm mt-2">Upload a file and click Analyze to detect deepfakes.</div>
            </div>
          ) : (
            <DetectionResult result={result} />
          )}
        </div>
      </div>
    </Layout>
  );
}

function DetectionResult({ result }) {
  const isFake = result.result === 'FAKE';

  return (
    <div className="bg-white border border-gray-200 rounded-3xl p-6 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className={`w-24 h-24 rounded-full flex items-center justify-center text-3xl font-bold flex-shrink-0 border-4 ${isFake ? 'border-red-500 text-red-400 bg-red-500/10' : 'border-green-500 text-green-400 bg-green-500/10'}`}>
          {Math.round(result.confidenceScore)}%
        </div>
        <div className="space-y-1">
          <div className={`text-xl font-bold ${isFake ? 'text-red-600' : 'text-green-600'}`}>
            {isFake ? '⚠️ Deepfake Detected' : '✅ Authentic Media'}
          </div>
          <p className="text-slate-500 text-sm">{result.recommendation}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Confidence', value: `${result.confidenceScore}%` },
          { label: 'Scan time', value: `${(result.analysisTime / 1000).toFixed(2)}s` },
          { label: 'Frames', value: result.framesAnalyzed }
        ].map(item => (
          <div key={item.label} className="rounded-3xl bg-white border border-gray-200 p-4 text-center">
            <div className="text-slate-500 text-xs uppercase tracking-[0.24em]">{item.label}</div>
            <div className="mt-3 text-slate-900 text-lg font-semibold">{item.value}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1">
          <span>Real: {result.realProbability}%</span>
          <span>Fake: {result.fakeProbability}%</span>
        </div>
        <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex">
          <div className="h-full bg-green-500 transition-all" style={{ width: `${result.realProbability}%` }}></div>
          <div className="h-full bg-red-500 transition-all" style={{ width: `${result.fakeProbability}%` }}></div>
        </div>
      </div>

      {result.signals?.length > 0 && (
        <div className="rounded-3xl bg-white border border-gray-200 p-4">
          <div className="text-slate-900 text-sm font-semibold mb-3">Analysis signals</div>
          <div className="space-y-2">
            {result.signals.map((signal, idx) => (
              <div key={idx} className="flex items-start gap-3 rounded-2xl bg-gray-50 border border-gray-100 p-3">
                <div className={`mt-1 h-2.5 w-2.5 rounded-full ${signal.severity === 'high' ? 'bg-red-500' : signal.severity === 'medium' ? 'bg-yellow-500' : 'bg-green-500'}`} />
                <div className="flex-1">
                  <div className="text-sm text-slate-900 font-medium">{signal.name}</div>
                  <div className="text-slate-500 text-xs">{signal.description}</div>
                </div>
                <div className={`text-xs font-semibold ${signal.severity === 'high' ? 'text-red-600' : signal.severity === 'medium' ? 'text-yellow-600' : 'text-green-600'}`}>
                  {signal.severity?.toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <a href={reportAPI.download(result._id)} className="block text-center w-full bg-primary hover:opacity-95 text-white font-semibold py-3 rounded-2xl transition-colors">
        📄 Download PDF Report
      </a>
    </div>
  );
}
