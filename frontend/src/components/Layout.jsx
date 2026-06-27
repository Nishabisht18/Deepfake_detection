import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const navItems = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Detect', to: '/detect' },
  { label: 'History', to: '/history' },
  { label: 'Reports', to: '/reports' }
];

export default function Layout({ title, children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900">
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="font-bold text-lg">DeepGuard</div>
            <div className="text-slate-500 text-sm">AI Deepfake Detection Platform</div>
          </div>
          <nav className="hidden md:flex items-center gap-3">
            {navItems.map(item => (
              <Link key={item.to} to={item.to} className="text-slate-700 hover:text-primary transition-colors">{item.label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="text-slate-700 text-sm">{user?.name}</span>
            <button onClick={logout} className="rounded-2xl bg-primary px-4 py-2 text-sm text-white hover:opacity-95 transition-colors">Logout</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">{title}</h1>
            <p className="text-slate-400">Upload media to verify authenticity and generate trustworthy reports.</p>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
