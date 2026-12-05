import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UploadCloud,
  FolderLock,
  KeyRound,
  History,
  ShieldCheck,
  Lock,
  Menu,
  X,
  Activity,
} from 'lucide-react';
import { fetchHealth } from '../api/cipherApi';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/upload', label: 'Upload & Encrypt', icon: UploadCloud },
  { to: '/files', label: 'My Secure Files', icon: FolderLock },
  { to: '/decrypt', label: 'Decryption Center', icon: KeyRound },
  { to: '/activities', label: 'Activity History', icon: History },
  { to: '/security', label: 'Security Overview', icon: ShieldCheck },
];

const PAGE_TITLES = {
  '/': {
    title: 'Security Operations Dashboard',
    subtitle: 'Real-time overview of AES-256-GCM encryption, storage usage, and audit metrics.',
  },
  '/upload': {
    title: 'Upload & Encrypt',
    subtitle: 'In-memory file ingestion, per-file DEK generation, and private Supabase storage.',
  },
  '/files': {
    title: 'My Secure Files',
    subtitle: 'Search, filter, inspect cryptographic metadata, decrypt, or delete stored files.',
  },
  '/decrypt': {
    title: 'Decryption Center',
    subtitle: 'Verify AES-256-GCM authentication tags and unwrap file keys before download.',
  },
  '/activities': {
    title: 'Activity History',
    subtitle: 'Chronological audit trail of uploads, encryptions, decryptions, and failed checks.',
  },
  '/security': {
    title: 'Security Overview & Simulator',
    subtitle: 'Inspect encryption-at-rest, encryption-in-transit, and architectural boundaries.',
  },
};

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({ status: 'checking', checks: null });
  const location = useLocation();

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth({ status: 'offline', checks: null });
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const pageMeta = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  const statusConfig =
    health.status === 'healthy'
      ? { dot: 'bg-cyan-400', text: 'API & Supabase Connected', badge: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10' }
      : health.status === 'degraded'
      ? { dot: 'bg-amber-400', text: 'Backend Degraded (Check .env)', badge: 'text-amber-300 border-amber-500/30 bg-amber-500/10' }
      : health.status === 'checking'
      ? { dot: 'bg-slate-400', text: 'Checking Backend...', badge: 'text-slate-300 border-slate-700 bg-slate-800/70' }
      : { dot: 'bg-rose-400', text: 'Backend Unreachable', badge: 'text-rose-300 border-rose-500/30 bg-rose-500/10' };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#0b1120] border-r border-slate-800/80">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 border border-cyan-400/30 text-cyan-400">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">CipherCloud</h1>
              <p className="text-[11px] font-medium text-cyan-400/90">AES-256-GCM Vault</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="px-3 py-5 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/20 text-cyan-300 border border-blue-500/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Activity className="h-3.5 w-3.5 text-purple-400" />
            <span>Crypto Engine</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
            Server-side <span className="font-mono text-cyan-300">AES-256-GCM</span> with per-file DEK wrapping &amp; private Supabase bucket.
          </p>
        </div>
        <div className="text-[11px] text-slate-500 px-1">
          Educational Simulator · Single-User Demo
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#070b14] text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden rounded-lg p-2 border border-slate-800 bg-[#0f172a] text-slate-300 hover:text-white"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-semibold text-white truncate">
                  {pageMeta.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 truncate">
                  {pageMeta.subtitle}
                </p>
              </div>
            </div>

            <div
              className={`hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shrink-0 ${statusConfig.badge}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusConfig.dot}`} />
              <span>{statusConfig.text}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
