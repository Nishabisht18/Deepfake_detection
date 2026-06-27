import { useEffect, useState } from 'react';
import { adminAPI } from '../services/api';
import Layout from '../components/Layout';

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([adminAPI.getStats(), adminAPI.getUsers({ page: 1, limit: 50 })])
      .then(([statsRes, usersRes]) => {
        setStats(statsRes.data);
        setUsers(usersRes.data.users || []);
      })
      .catch(() => setError('Unable to load admin dashboard.'));
  }, []);

  return (
    <Layout title="Admin Panel">
      <div className="space-y-6">
        <div className="rounded-3xl bg-white border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-slate-900">System analytics</h2>
          <p className="text-slate-500 mt-2">Manage users and monitor detection performance.</p>
        </div>

        {error && <div className="rounded-3xl bg-red-50 border border-red-100 p-6 text-red-700">{error}</div>}

        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { label: 'Total users', value: stats?.totalUsers ?? '--' },
            { label: 'Total scans', value: stats?.totalDetections ?? '--' },
            { label: 'Accuracy', value: stats ? `${stats.accuracy}%` : '--' }
          ].map(card => (
            <div key={card.label} className="rounded-3xl bg-white border border-gray-200 p-6">
              <div className="text-sm uppercase tracking-[0.24em] text-slate-500">{card.label}</div>
              <div className="mt-4 text-3xl font-semibold text-slate-900">{card.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-3xl bg-white border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">User management</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead className="border-b border-gray-100 text-slate-500">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Active</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user._id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-slate-900">{user.name}</td>
                    <td className="py-3 px-4 text-slate-700">{user.email}</td>
                    <td className="py-3 px-4 text-slate-700">{user.role}</td>
                    <td className="py-3 px-4 text-slate-700">{user.isActive ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
