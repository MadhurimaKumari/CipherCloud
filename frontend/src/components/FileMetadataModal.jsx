import { ShieldCheck, X, Lock } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatBytes, formatDateTime, formatDurationMs } from '../utils/formatters';

export default function FileMetadataModal({ file, onClose }) {
  if (!file) return null;

  const rows = [
    { label: 'File ID (UUID)', value: file.id, mono: true },
    { label: 'Original Filename', value: file.original_filename },
    { label: 'MIME Type', value: file.mime_type, mono: true },
    { label: 'Original Size', value: formatBytes(file.file_size), mono: true },
    { label: 'Encrypted Size', value: formatBytes(file.encrypted_size), mono: true },
    { label: 'Cipher Algorithm', value: file.algorithm, mono: true },
    { label: 'Private Storage Path', value: file.encrypted_path, mono: true },
    { label: 'Initialization Vector (IV)', value: file.iv, mono: true },
    { label: 'GCM Auth Tag (128-bit)', value: file.auth_tag, mono: true },
    {
      label: 'Per-File DEK Protection',
      value: file.key_wrapped ? 'Wrapped with Server Master KEK (Never Exposed)' : 'Unknown',
    },
    { label: 'Encryption Duration', value: formatDurationMs(file.encryption_duration_ms), mono: true },
    {
      label: 'Last Decryption Duration',
      value: formatDurationMs(file.last_decryption_duration_ms),
      mono: true,
    },
    { label: 'Total Decryptions', value: String(file.decryption_count ?? 0), mono: true },
    { label: 'Uploaded At', value: formatDateTime(file.created_at) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b1120] border border-slate-800 shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between gap-3 px-6 py-4 bg-[#0b1120] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-white truncate">
                Cryptographic Metadata Envelope
              </h3>
              <p className="text-xs text-slate-400 truncate">{file.original_filename}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge value={file.status} />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-3">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 rounded-xl bg-[#0f172a] border border-slate-800/80 px-4 py-2.5"
            >
              <div className="text-xs font-medium text-slate-400">{row.label}</div>
              <div
                className={`sm:col-span-2 text-xs text-slate-100 break-all ${
                  row.mono ? 'font-mono' : ''
                }`}
              >
                {row.value}
              </div>
            </div>
          ))}

          <div className="mt-4 rounded-xl bg-blue-500/10 border border-blue-500/20 p-3.5 flex items-start gap-2.5 text-xs text-blue-200">
            <Lock className="h-4 w-4 shrink-0 mt-0.5 text-cyan-400" />
            <span>
              The wrapped Data Encryption Key (DEK) and Server Master Key remain strictly inside PostgreSQL and backend environment variables and are never transmitted to the browser.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
