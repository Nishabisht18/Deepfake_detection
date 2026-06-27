import { useEffect, useState } from 'react';
import { detectAPI, reportAPI } from '../services/api';
import Layout from '../components/Layout';

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    detectAPI.getHistory({ page: 1, limit: 50 })
      .then(res => setReports(res.data.detections || []))
      .catch(() => setError('Unable to load reports.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Reports">
      <div className="space-y-6">
        <div className="rounded-3xl bg-white border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-slate-900">Download reports</h2>
          <p className="text-slate-500 mt-2">Generate a PDF summary for each scan.</p>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-gray-200 p-6 text-slate-500">Loading reports...</div>
        ) : error ? (
          <div className="rounded-3xl bg-red-500/10 border border-red-500/20 p-6 text-red-200">{error}</div>
        ) : (
          <div className="grid gap-4">
            {reports.map(item => (
              <div key={item._id} className="rounded-3xl bg-white border border-gray-200 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-slate-900 font-semibold">{item.originalName}</div>
                  <div className="text-slate-500 text-sm">{item.fileType} • {item.result} • {new Date(item.uploadedAt).toLocaleDateString()}</div>
                </div>
                <a href={reportAPI.download(item._id)} target="_blank" rel="noreferrer"
                  className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:opacity-95 transition-colors">
                  Download PDF
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
