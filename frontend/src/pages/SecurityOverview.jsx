import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  GlobeLock,
  Database,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Server,
} from 'lucide-react';
import { fetchDashboardStats, fetchFiles } from '../api/cipherApi';
import { API_BASE_URL } from '../api/client';
import { formatBytes, formatDurationMs } from '../utils/formatters';

export default function SecurityOverview() {
  const [stats, setStats] = useState(null);
  const [sampleFiles, setSampleFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchDashboardStats(), fetchFiles()])
      .then(([statsData, filesData]) => {
        setStats(statsData);
        setSampleFiles(filesData.slice(0, 4));
      })
      .catch(() => {
        // Keep overview readable even if backend is offline
      })
      .finally(() => setLoading(false));
  }, []);

  const browserHttps =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const apiHttps = API_BASE_URL.startsWith('https://');

  return (
    <div className="space-y-6">
      {/* Architecture Flow Banner */}
      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/20 p-2 text-cyan-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              End-to-End Request &amp; Cryptographic Data Flow
            </h3>
            <p className="text-xs text-slate-400">
              Visualizing Encryption in Transit (TLS/HTTPS) and Encryption at Rest (AES-256-GCM)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-stretch">
          <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-300">1. React Client</span>
              <GlobeLock className="h-4 w-4 text-blue-400" />
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Uploads file over HTTPS/TLS to Express API. Zero encryption keys or Supabase credentials exist in the browser.
            </p>
          </div>

          <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-purple-300">2. Express RAM Buffer</span>
              <Server className="h-4 w-4 text-purple-400" />
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Multer <span className="font-mono text-slate-300">memoryStorage()</span> holds file in RAM, generates random 256-bit DEK + 96-bit IV, and encrypts with AES-256-GCM.
            </p>
          </div>

          <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-cyan-300">3. Key Wrapping (KEK)</span>
              <Lock className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              The per-file DEK is wrapped using the backend Master Key (<span className="font-mono text-slate-300">ENCRYPTION_MASTER_KEY</span>) via AES-256-GCM before DB persistence.
            </p>
          </div>

          <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-300">4. Private Supabase</span>
              <Database className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Ciphertext <span className="font-mono text-slate-300">.enc</span> goes to a private Storage bucket; IV, 128-bit auth tag, and wrapped DEK go to PostgreSQL.
            </p>
          </div>
        </div>
      </div>

      {/* Encryption in Transit & At Rest Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <GlobeLock className="h-5 w-5 text-blue-400" />
            <h3 className="text-sm font-semibold text-white">Encryption in Transit (HTTPS / TLS)</h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            In deployment, Vercel serves the React application over HTTPS and Render exposes the Node.js REST API over HTTPS. All requests between the backend and Supabase PostgreSQL/Storage also travel over TLS 1.2/1.3.
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-[#0f172a] border border-slate-800 px-4 py-2.5">
              <span className="text-slate-400">Frontend Origin Protocol</span>
              <span className={`font-mono ${browserHttps ? 'text-emerald-300' : 'text-amber-300'}`}>
                {typeof window !== 'undefined' ? window.location.protocol.replace(':', '').toUpperCase() : 'HTTP'}{' '}
                {browserHttps ? '(Production TLS)' : '(Local Dev)'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#0f172a] border border-slate-800 px-4 py-2.5">
              <span className="text-slate-400">Configured API Endpoint</span>
              <span className={`font-mono truncate max-w-[240px] ${apiHttps ? 'text-emerald-300' : 'text-cyan-300'}`}>
                {API_BASE_URL}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-purple-400" />
            <h3 className="text-sm font-semibold text-white">Measured Crypto Performance</h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            CipherCloud measures server-side AES-256-GCM encryption and decryption durations using high-resolution timers (<span className="font-mono text-slate-300">perf_hooks</span>) and stores them in PostgreSQL.
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4">
              <div className="text-slate-400">Avg Encryption Time</div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-purple-300">
                {loading ? '—' : formatDurationMs(stats?.avgEncryptionDurationMs ?? 0)}
              </div>
            </div>
            <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4">
              <div className="text-slate-400">Avg Decryption Time</div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-cyan-300">
                {loading ? '—' : formatDurationMs(stats?.avgDecryptionDurationMs ?? 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Encryption-at-Rest Verification Panel */}
      <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Encryption at Rest Verification (Live Supabase Records)
              </h3>
              <p className="text-xs text-slate-400">
                Proof that stored objects in Supabase Storage are opaque ciphertext blobs inside a private bucket.
              </p>
            </div>
          </div>
        </div>

        {sampleFiles.length === 0 ? (
          <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-5 text-xs text-slate-400">
            No encrypted files stored yet. Upload a file to inspect its live private bucket path, unique IV, and 128-bit authentication tag here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sampleFiles.map((file) => (
              <div
                key={file.id}
                className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white truncate">
                    {file.original_filename}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Private .enc
                  </span>
                </div>
                <div className="font-mono text-[11px] text-purple-300 truncate">
                  Bucket Object: {file.encrypted_path}
                </div>
                <div className="font-mono text-[11px] text-slate-400 truncate">
                  IV: {file.iv}
                </div>
                <div className="font-mono text-[11px] text-slate-400 truncate">
                  Tag: {file.auth_tag}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-300 pt-1">
                  <span>{formatBytes(file.file_size)}</span>
                  <ArrowRight className="h-3 w-3 text-slate-500" />
                  <span className="font-mono text-cyan-300">
                    {formatBytes(file.encrypted_size)} ciphertext
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Architectural & Security Boundary Disclosure */}
      <div className="rounded-2xl bg-amber-500/5 border border-amber-500/25 p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-amber-300">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <h3 className="text-sm font-semibold">
            Security Architecture Scope &amp; Educational Limitations
          </h3>
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-slate-300 list-disc pl-5 leading-relaxed">
          <li>
            <strong className="text-white">Server-Side Encryption (Not Client-Side E2EE):</strong>{' '}
            CipherCloud encrypts files on the Node.js backend before uploading them to Supabase Storage. Because the backend receives the plaintext over HTTPS and holds the Master Key, this is <em>server-side encryption</em>, not zero-knowledge client-side or end-to-end encryption.
          </li>
          <li>
            <strong className="text-white">Single-User Educational Demonstration:</strong>{' '}
            Version 1 does not include user login or multi-tenant authentication. All records use a single demo workspace scope, and PostgreSQL Row Level Security (RLS) blocks anonymous browser access while the Express server uses the Service Role Key exclusively server-side.
          </li>
          <li>
            <strong className="text-white">Production Hardening Path:</strong>{' '}
            For real multi-user production workloads, add Supabase Auth / JWT verification on every API route, enforce per-user ownership checks and RLS policies, and manage the Master KEK with a dedicated Cloud KMS or Hardware Security Module (HSM) with key rotation.
          </li>
        </ul>
      </div>
    </div>
  );
}
