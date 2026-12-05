import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, Search, AlertCircle } from 'lucide-react';
import { fetchActivities } from '../api/cipherApi';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDateTime, formatDurationMs } from '../utils/formatters';

export default function ActivityHistory() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [operationFilter, setOperationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchActivities({
        search: search.trim(),
        operationType: operationFilter,
        status: statusFilter,
        limit: 150,
      });
      setActivities(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, operationFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadActivities();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadActivities]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by file name..."
              className="w-full rounded-xl bg-[#0f172a] border border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={operationFilter}
              onChange={(e) => setOperationFilter(e.target.value)}
              className="w-full rounded-xl bg-[#0f172a] border border-slate-800 px-3.5 py-2.5 text-sm text-slate-200 focus:border-cyan-500/60 focus:outline-none"
              aria-label="Filter by operation type"
            >
              <option value="ALL">All Operations</option>
              <option value="UPLOAD">UPLOAD</option>
              <option value="ENCRYPT">ENCRYPT</option>
              <option value="DECRYPT">DECRYPT</option>
              <option value="DELETE">DELETE</option>
              <option value="UPLOAD_FAILED">UPLOAD_FAILED</option>
              <option value="ENCRYPT_FAILED">ENCRYPT_FAILED</option>
              <option value="DECRYPT_FAILED">DECRYPT_FAILED</option>
              <option value="DELETE_FAILED">DELETE_FAILED</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl bg-[#0f172a] border border-slate-800 px-3.5 py-2.5 text-sm text-slate-200 focus:border-cyan-500/60 focus:outline-none"
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={loadActivities}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0f172a] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3 text-sm text-rose-200">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && activities.length === 0 ? (
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-12 text-center text-sm text-slate-400">
          Loading audit logs from Supabase PostgreSQL...
        </div>
      ) : activities.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity history recorded"
          description="Upload, decrypt, or delete files to see real-time audit logs stored in Supabase PostgreSQL."
        />
      ) : (
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#0f172a]/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">File Name</th>
                  <th className="px-4 py-3.5">Operation</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs sm:text-sm">
                {activities.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-100 max-w-[220px] truncate" title={item.file_name}>
                      {item.file_name}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge value={item.operation_type} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-300 whitespace-nowrap">
                      {formatDurationMs(item.duration_ms)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400 max-w-md">
                      {item.details || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
