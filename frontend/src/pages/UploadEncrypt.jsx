import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lock,
  CheckCircle2,
  AlertCircle,
  Cpu,
  HardDriveUpload,
  KeyRound,
  FolderLock,
} from 'lucide-react';
import FileUploadDropzone from '../components/FileUploadDropzone';
import { uploadAndEncryptFile } from '../api/cipherApi';
import {
  formatBytes,
  formatDurationMs,
  validateClientFile,
} from '../utils/formatters';

export default function UploadEncrypt() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [serverError, setServerError] = useState('');
  const [encryptedResult, setEncryptedResult] = useState(null);

  const handleFileSelect = (file) => {
    setServerError('');
    setEncryptedResult(null);
    setUploadProgress(0);
    const errorMsg = validateClientFile(file);
    if (errorMsg) {
      setSelectedFile(file);
      setValidationError(errorMsg);
      return;
    }
    setValidationError('');
    setSelectedFile(file);
  };

  const handleClear = () => {
    setSelectedFile(null);
    setValidationError('');
    setServerError('');
    setUploadProgress(0);
  };

  const handleEncryptAndUpload = async () => {
    if (!selectedFile || validationError) return;

    setUploading(true);
    setServerError('');
    setEncryptedResult(null);
    setUploadProgress(0);

    try {
      const result = await uploadAndEncryptFile(selectedFile, (percent) => {
        setUploadProgress(percent);
      });
      setEncryptedResult(result);
      setSelectedFile(null);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-white">
              Select File for Cloud Encryption
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Files are streamed into backend memory via Multer <span className="font-mono text-slate-300">memoryStorage()</span>, encrypted with a unique 256-bit DEK, and stored privately in Supabase.
            </p>
          </div>

          <FileUploadDropzone
            selectedFile={selectedFile}
            validationError={validationError}
            disabled={uploading}
            onFileSelect={handleFileSelect}
            onClear={handleClear}
          />

          {uploading && (
            <div className="space-y-2 rounded-xl bg-[#0f172a] border border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-300 font-medium">
                  {uploadProgress < 100
                    ? 'Uploading to backend RAM buffer...'
                    : 'Encrypting with AES-256-GCM & pushing to Supabase Storage...'}
                </span>
                <span className="font-mono text-slate-300">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-cyan-400 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {serverError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3 text-sm text-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-medium">Encryption / Upload Failed</p>
                <p className="text-xs text-rose-300/90 mt-1">{serverError}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleEncryptAndUpload}
              disabled={!selectedFile || Boolean(validationError) || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Lock className="h-4 w-4" />
              <span>{uploading ? 'Encrypting & Storing...' : 'Encrypt & Upload to Cloud'}</span>
            </button>
          </div>
        </div>

        {encryptedResult && (
          <div className="rounded-2xl bg-[#0b1120] border border-emerald-500/30 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-semibold text-white">
                    File Encrypted &amp; Stored Securely
                  </h4>
                  <p className="text-xs text-slate-400">
                    {encryptedResult.original_filename} · Encrypted in{' '}
                    <span className="font-mono text-emerald-300">
                      {formatDurationMs(encryptedResult.encryption_duration_ms)}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                <div className="text-slate-400">Algorithm</div>
                <div className="mt-1 font-mono text-cyan-300">{encryptedResult.algorithm}</div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3">
                <div className="text-slate-400">Encrypted Blob Size</div>
                <div className="mt-1 font-mono text-slate-200">
                  {formatBytes(encryptedResult.encrypted_size)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3 sm:col-span-2">
                <div className="text-slate-400">Initialization Vector (96-bit IV)</div>
                <div className="mt-1 font-mono text-slate-200 break-all">{encryptedResult.iv}</div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3 sm:col-span-2">
                <div className="text-slate-400">GCM Authentication Tag (128-bit)</div>
                <div className="mt-1 font-mono text-slate-200 break-all">
                  {encryptedResult.auth_tag}
                </div>
              </div>
              <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-3 sm:col-span-2">
                <div className="text-slate-400">Private Supabase Storage Path</div>
                <div className="mt-1 font-mono text-purple-300 break-all">
                  {encryptedResult.encrypted_path}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/files"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800"
              >
                <FolderLock className="h-3.5 w-3.5 text-cyan-400" />
                <span>View in My Secure Files</span>
              </Link>
              <Link
                to={`/decrypt?fileId=${encryptedResult.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-medium text-white hover:bg-purple-500"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Test Decryption</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Pipeline Explanation Sidebar */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-5">
          <h3 className="text-sm font-semibold text-white">
            How CipherCloud Protects Your File
          </h3>

          <div className="space-y-4 text-xs text-slate-300">
            <div className="flex items-start gap-3 rounded-xl bg-[#0f172a] border border-slate-800/80 p-3.5">
              <Cpu className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">1. Zero-Disk RAM Ingestion</p>
                <p className="mt-1 text-slate-400 leading-relaxed">
                  Multer <span className="font-mono text-slate-300">memoryStorage()</span> holds the uploaded buffer solely in RAM. No temporary plaintext file is ever written to the server disk.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-[#0f172a] border border-slate-800/80 p-3.5">
              <KeyRound className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">2. Per-File DEK + Envelope Wrapping</p>
                <p className="mt-1 text-slate-400 leading-relaxed">
                  A unique 256-bit Data Encryption Key (DEK) and 96-bit IV are generated per file. The DEK is then wrapped using the backend Master Key before storage.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-[#0f172a] border border-slate-800/80 p-3.5">
              <HardDriveUpload className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">3. Private Supabase Storage</p>
                <p className="mt-1 text-slate-400 leading-relaxed">
                  Only the encrypted ciphertext buffer is uploaded to a private Supabase bucket. The IV, auth tag, and wrapped DEK are stored separately in PostgreSQL.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
