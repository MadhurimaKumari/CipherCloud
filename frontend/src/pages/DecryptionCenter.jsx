import { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  KeyRound,
  ShieldCheck,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Lock,
  UploadCloud,
} from 'lucide-react';
import {
  fetchFiles,
  fetchFileById,
  decryptAndDownloadFile,
} from '../api/cipherApi';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import {
  formatBytes,
  formatDateTime,
  formatDurationMs,
  triggerBlobDownload,
} from '../utils/formatters';

export default function DecryptionCenter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [files, setFiles] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('fileId') || '');
  const [selectedFile, setSelectedFile] = useState(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [decrypting, setDecrypting] = useState(false);

  const [decryptSuccess, setDecryptSuccess] = useState(null);
  const [error, setError] = useState('');

  const loadFiles = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const list = await fetchFiles();
      setFiles(list);
      if (list.length > 0) {
        const requestedId = searchParams.get('fileId');
        const exists = list.some((f) => f.id === requestedId);
        const targetId = exists ? requestedId : list[0].id;
        setSelectedId(targetId);
      } else {
        setSelectedId('');
        setSelectedFile(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedFile(null);
      return;
    }

    let active = true;
    setLoadingDetail(true);
    setDecryptSuccess(null);
    setError('');

    fetchFileById(selectedId)
      .then((detail) => {
        if (active) setSelectedFile(detail);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleSelectFile = (id) => {
    setSelectedId(id);
    setSearchParams({ fileId: id });
  };

  const handleDecrypt = async () => {
    if (!selectedFile) return;
    setDecrypting(true);
    setError('');
    setDecryptSuccess(null);

    try {
      const result = await decryptAndDownloadFile(
        selectedFile.id,
        selectedFile.original_filename
      );
      triggerBlobDownload(result.blob, result.filename);

      setDecryptSuccess({
        filename: result.filename,
        decryptionDurationMs: result.decryptionDurationMs,
        algorithm: result.algorithm,
        authTagVerified: result.authTagVerified,
      });

      // Refresh metadata to show incremented decryption count and duration
      const refreshed = await fetchFileById(selectedFile.id);
      setSelectedFile(refreshed);
    } catch (err) {
      setError(err.message);
      // Refresh metadata in case status transitioned to CORRUPTED
      try {
        const refreshed = await fetchFileById(selectedFile.id);
        setSelectedFile(refreshed);
      } catch {
        // ignore
      }
    } finally {
      setDecrypting(false);
    }
  };

  return (
    <div className="space-y-6">
      {loadingList ? (
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-12 text-center text-sm text-slate-400">
          Loading encrypted vault records...
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No encrypted files available to decrypt"
          description="Upload and encrypt a file first, then return here to verify its AES-256-GCM authentication tag and decrypt it."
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* File Selector List */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Select Encrypted File ({files.length})
              </h3>
              <button
                type="button"
                onClick={loadFiles}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {files.map((file) => {
                const isSelected = file.id === selectedId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => handleSelectFile(file.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/15 border-cyan-500/40'
                        : 'bg-[#0f172a] border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white truncate">
                        {file.original_filename}
                      </span>
                      <StatusBadge value={file.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono">{formatBytes(file.file_size)}</span>
                      <span>{formatDateTime(file.created_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Decryption Workbench */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-5">
              {loadingDetail || !selectedFile ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  Loading cryptographic envelope...
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800/80">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {selectedFile.original_filename}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {selectedFile.mime_type} · Original {formatBytes(selectedFile.file_size)} · Encrypted {formatBytes(selectedFile.encrypted_size)}
                      </p>
                    </div>
                    <StatusBadge value={selectedFile.status} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5">
                      <div className="text-slate-400">Cipher Suite</div>
                      <div className="mt-1 font-mono text-cyan-300">{selectedFile.algorithm}</div>
                    </div>
                    <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5">
                      <div className="text-slate-400">DEK Key Protection</div>
                      <div className="mt-1 text-slate-200 flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-purple-400" />
                        <span>
                          {selectedFile.key_wrapped ? 'Wrapped with Master KEK' : 'Unavailable'}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5 sm:col-span-2">
                      <div className="text-slate-400">Private Bucket Object Path</div>
                      <div className="mt-1 font-mono text-slate-200 break-all">
                        {selectedFile.encrypted_path}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5">
                      <div className="text-slate-400">96-bit IV (Hex)</div>
                      <div className="mt-1 font-mono text-slate-300 break-all">
                        {selectedFile.iv}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3.5">
                      <div className="text-slate-400">128-bit GCM Auth Tag (Hex)</div>
                      <div className="mt-1 font-mono text-slate-300 break-all">
                        {selectedFile.auth_tag}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-4 text-xs text-blue-200 space-y-1.5">
                    <div className="font-semibold text-white flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-cyan-400" />
                      <span>Strict Authenticated Decryption Policy</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      On click, the backend downloads the ciphertext from private Supabase Storage, unwraps the file&apos;s DEK using the server Master Key, and verifies the 128-bit GCM authentication tag. If any byte or tag is corrupted, decryption aborts and zero bytes are returned.
                    </p>
                  </div>

                  {error && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3 text-sm text-rose-200">
                      <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
                      <div>
                        <p className="font-semibold">Decryption &amp; Integrity Check Failed</p>
                        <p className="text-xs text-rose-300 mt-1">{error}</p>
                      </div>
                    </div>
                  )}

                  {decryptSuccess && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-start gap-3 text-sm text-emerald-200">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Authentication Tag Verified &amp; File Decrypted
                        </p>
                        <p className="text-xs text-emerald-300/90 mt-1">
                          Downloaded <span className="font-medium">{decryptSuccess.filename}</span> ·{' '}
                          {decryptSuccess.algorithm} · Duration:{' '}
                          <span className="font-mono">
                            {formatDurationMs(decryptSuccess.decryptionDurationMs)}
                          </span>
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <div className="text-xs text-slate-400">
                      Previous decryptions:{' '}
                      <span className="font-mono text-slate-200">
                        {selectedFile.decryption_count}
                      </span>{' '}
                      · Last duration:{' '}
                      <span className="font-mono text-slate-200">
                        {formatDurationMs(selectedFile.last_decryption_duration_ms)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleDecrypt}
                      disabled={decrypting}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {decrypting
                          ? 'Verifying Tag & Decrypting...'
                          : 'Decrypt & Download File'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
