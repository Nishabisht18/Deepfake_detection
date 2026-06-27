import { useEffect, useState } from 'react';
import { analyticsAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    setError('');
    setLoading(true);

    analyticsAPI.getStats()
      .then(res => setStats(res.data))
      .catch(() => setError('Unable to load dashboard stats.'))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-sm uppercase text-slate-500">Welcome back,</p>
            <h1 className="text-4xl font-bold">{user?.name || 'DeepGuard User'}</h1>
          </div>
          <div className="rounded-3xl bg-white border border-gray-200 p-4 shadow-sm">
            <div className="text-slate-500 text-sm">Active role</div>
            <div className="mt-2 text-xl font-semibold text-primary">{user?.role}</div>
          </div>
        </header>

        {error && <div className="rounded-3xl bg-red-50 border border-red-100 p-4 text-red-700">{error}</div>}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total scans', value: stats?.totalDetections ?? '--' },
            { label: 'Real media', value: stats?.realCount ?? '--' },
            { label: 'Deepfakes', value: stats?.fakeCount ?? '--' },
            { label: 'Accuracy', value: stats ? `${stats.accuracy}%` : '--' }
          ].map(card => (
            <div key={card.label} className="rounded-3xl bg-white border border-gray-200 p-6 shadow-sm">
              <div className="text-sm uppercase tracking-[0.24em] text-slate-500">{card.label}</div>
              <div className="mt-4 text-3xl font-semibold text-slate-900">{card.value}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-3xl bg-white border border-gray-200 p-6">
            <h2 className="text-xl font-semibold">Recent trends</h2>
            <p className="mt-3 text-slate-500">Daily detection volume and fake rate provide real-time insights into user behavior.</p>
          </section>
          <section className="rounded-3xl bg-white border border-gray-200 p-6">
            <h2 className="text-xl font-semibold">System status</h2>
            <div className="mt-4 space-y-2 text-slate-500">
              <p>Server health ✓</p>
              <p>Upload pipeline ✓</p>
              <p>AI detection engine ✓</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
