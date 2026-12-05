import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Files,
  Lock,
  KeyRound,
  HardDrive,
  RefreshCw,
  UploadCloud,
  ArrowRight,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { fetchDashboardStats } from '../api/cipherApi';
import StatCard from '../components/StatCard';
import PerformanceChart from '../components/PerformanceChart';
import StatusBadge from '../components/StatusBadge';
import { formatBytes, formatDateTime, formatDurationMs } from '../utils/formatters';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="inline-block h-2 w-2 rounded-full bg-cyan-400" />
          <span>Live metrics from Supabase PostgreSQL &amp; Storage</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            <span>Upload &amp; Encrypt</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <p className="font-medium">Could not load dashboard metrics</p>
            <p className="text-xs text-rose-300/90 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Uploaded Files"
          value={loading && !stats ? '—' : stats?.totalUploadedFiles ?? 0}
          subtitle="Active records in PostgreSQL"
          icon={Files}
          accent="blue"
        />
        <StatCard
          title="Total Encrypted Files"
          value={loading && !stats ? '—' : stats?.totalEncryptedFiles ?? 0}
          subtitle={
            stats?.totalCorruptedFiles
              ? `${stats.totalCorruptedFiles} marked corrupted`
              : 'AES-256-GCM verified at rest'
          }
          icon={Lock}
          accent="purple"
        />
        <StatCard
          title="Total Decrypted Ops"
          value={loading && !stats ? '—' : stats?.totalDecryptedOperations ?? 0}
          subtitle={
            stats?.totalFailedOperations
              ? `${stats.totalFailedOperations} failed attempts logged`
              : '100% auth tag verification'
          }
          icon={KeyRound}
          accent="cyan"
        />
        <StatCard
          title="Cloud Storage Used"
          value={loading && !stats ? '—' : formatBytes(stats?.totalStorageUsedBytes ?? 0)}
          subtitle={`Original: ${formatBytes(stats?.totalOriginalSizeBytes ?? 0)}`}
          icon={HardDrive}
          accent="emerald"
        />
      </div>

      {/* Main Grid: Performance Chart + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <PerformanceChart
            series={stats?.performanceSeries || []}
            avgEncryptMs={stats?.avgEncryptionDurationMs || 0}
            avgDecryptMs={stats?.avgDecryptionDurationMs || 0}
          />
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-2 text-blue-400">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Recent File Activities</h3>
                <p className="text-xs text-slate-400">Latest audit events</p>
              </div>
            </div>
            <Link
              to="/activities"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 flex-1 space-y-2.5">
            {loading && !stats ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading recent activity...
              </div>
            ) : !stats?.recentActivities?.length ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No file activities recorded yet.
              </div>
            ) : (
              stats.recentActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="rounded-xl bg-[#0f172a] border border-slate-800/80 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={activity.operation_type} />
                      <StatusBadge value={activity.status} />
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-200 truncate">
                      {activity.file_name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatDateTime(activity.created_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-xs text-slate-300">
                      {formatDurationMs(activity.duration_ms)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
