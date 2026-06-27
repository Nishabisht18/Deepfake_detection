import { useEffect, useState } from 'react';
import { detectAPI } from '../services/api';
import Layout from '../components/Layout';

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    detectAPI.getHistory({ page: 1, limit: 50 })
      .then(res => setHistory(res.data.detections || []))
      .catch(() => setError('Could not load detection history.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Detection History">
      <div className="space-y-6">
        <div className="rounded-3xl bg-white border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-slate-900">Recent scans</h2>
          <p className="text-slate-500 mt-2">Review your uploaded files and detection outcomes.</p>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-gray-200 p-6 text-slate-500">Loading history...</div>
        ) : error ? (
          <div className="rounded-3xl bg-red-500/10 border border-red-500/20 p-6 text-red-200">{error}</div>
        ) : history.length === 0 ? (
          <div className="rounded-3xl bg-white border border-gray-200 p-6 text-slate-500">No history available. Upload a file to get started.</div>
        ) : (
          <div className="overflow-x-auto rounded-3xl bg-white border border-gray-200 p-4">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead>
                <tr className="border-b border-gray-100 text-slate-500">
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map(item => (
                  <tr key={item._id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-slate-900">{item.originalName}</td>
                    <td className="py-3 px-4 text-slate-700">{item.fileType}</td>
                    <td className={`py-3 px-4 font-semibold ${item.result === 'FAKE' ? 'text-red-600' : 'text-green-600'}`}>{item.result}</td>
                    <td className="py-3 px-4">{item.confidenceScore}%</td>
                    <td className="py-3 px-4 text-slate-500">{new Date(item.uploadedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
