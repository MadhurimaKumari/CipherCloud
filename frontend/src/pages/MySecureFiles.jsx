import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  Trash2,
  Eye,
  RefreshCw,
  FolderLock,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  fetchFiles,
  fetchFileById,
  decryptAndDownloadFile,
  deleteEncryptedFile,
} from '../api/cipherApi';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';
import FileMetadataModal from '../components/FileMetadataModal';
import {
  formatBytes,
  formatDateTime,
  formatDurationMs,
  getShortMimeLabel,
  triggerBlobDownload,
} from '../utils/formatters';

export default function MySecureFiles() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [downloadingId, setDownloadingId] = useState(null);
  const [inspectingId, setInspectingId] = useState(null);
  const [inspectedFile, setInspectedFile] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchFiles({
        search: search.trim(),
        type: typeFilter,
        status: statusFilter,
      });
      setFiles(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFiles();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadFiles]);

  const handleInspect = async (fileId) => {
    setInspectingId(fileId);
    setBanner(null);
    try {
      const fullMetadata = await fetchFileById(fileId);
      setInspectedFile(fullMetadata);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setInspectingId(null);
    }
  };

  const handleDownload = async (file) => {
    setDownloadingId(file.id);
    setBanner(null);
    try {
      const result = await decryptAndDownloadFile(file.id, file.original_filename);
      triggerBlobDownload(result.blob, result.filename);
      setBanner({
        type: 'success',
        text: `Decrypted "${result.filename}" in ${formatDurationMs(result.decryptionDurationMs)} (AES-256-GCM auth tag verified).`,
      });
      loadFiles();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      loadFiles();
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);
    try {
      await deleteEncryptedFile(deleteTarget.id);
      setBanner({
        type: 'success',
        text: `Permanently deleted "${deleteTarget.original_filename}" from Supabase Storage and PostgreSQL.`,
      });
      setDeleteTarget(null);
      loadFiles();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files by name..."
              className="w-full rounded-xl bg-[#0f172a] border border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl bg-[#0f172a] border border-slate-800 px-3.5 py-2.5 text-sm text-slate-200 focus:border-cyan-500/60 focus:outline-none"
              aria-label="Filter by file type"
            >
              <option value="ALL">All File Types</option>
              <option value="pdf">PDF Documents</option>
              <option value="image">Images (PNG, JPG, WEBP)</option>
              <option value="text">Text / CSV / JSON / MD</option>
              <option value="document">Office Documents</option>
              <option value="archive">ZIP Archives</option>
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
              <option value="ENCRYPTED">ENCRYPTED</option>
              <option value="CORRUPTED">CORRUPTED</option>
            </select>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={loadFiles}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0f172a] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border p-4 flex items-start gap-3 text-sm ${
            banner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Files Table */}
      {loading && files.length === 0 ? (
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-12 text-center text-sm text-slate-400">
          Loading encrypted files from Supabase...
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={FolderLock}
          title="No encrypted files found"
          description={
            search || typeFilter !== 'ALL' || statusFilter !== 'ALL'
              ? 'No files match your current search or filter criteria.'
              : 'Upload a file to encrypt it with AES-256-GCM and store it securely in Supabase.'
          }
          action={
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Upload &amp; Encrypt File</span>
            </Link>
          }
        />
      ) : (
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#0f172a]/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">File Name</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Size</th>
                  <th className="px-4 py-3.5">Cipher / Time</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Uploaded</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {files.map((file) => (
                  <tr
                    key={file.id}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-5 py-4 max-w-[260px]">
                      <div className="font-medium text-slate-100 truncate" title={file.original_filename}>
                        {file.original_filename}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 truncate">
                        {file.encrypted_path}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-md bg-slate-800 px-2 py-1 text-xs font-mono text-slate-300">
                        {getShortMimeLabel(file.mime_type)}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-slate-300">
                      <div>{formatBytes(file.file_size)}</div>
                      <div className="text-[11px] text-slate-500">
                        Enc: {formatBytes(file.encrypted_size)}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      <div className="font-mono text-cyan-300">{file.algorithm}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {formatDurationMs(file.encryption_duration_ms)} · {file.decryption_count}x dec
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge value={file.status} />
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(file.created_at)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleInspect(file.id)}
                          disabled={inspectingId === file.id}
                          title="Inspect cryptographic metadata"
                          className="rounded-lg border border-slate-700/80 bg-slate-800/60 p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors disabled:opacity-50"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          disabled={downloadingId === file.id}
                          title="Decrypt & download original file"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/90 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{downloadingId === file.id ? 'Decrypting...' : 'Decrypt'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(file)}
                          title="Delete file from storage and database"
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FileMetadataModal
        file={inspectedFile}
        onClose={() => setInspectedFile(null)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Encrypted File"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.original_filename}"? This removes both the encrypted blob from Supabase Storage and its cryptographic metadata from PostgreSQL.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
