import { BarChart3 } from 'lucide-react';
import { formatDurationMs } from '../utils/formatters';

export default function PerformanceChart({
  series = [],
  avgEncryptMs = 0,
  avgDecryptMs = 0,
}) {
  const maxDuration = Math.max(
    ...series.map((item) => Number(item.duration_ms || 0)),
    avgEncryptMs,
    avgDecryptMs,
    1
  );

  return (
    <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-purple-500/10 border border-purple-500/20 p-2 text-purple-400">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Cryptographic Performance Metrics
            </h3>
            <p className="text-xs text-slate-400">
              Recent AES-256-GCM encryption &amp; decryption execution times
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-purple-400" />
            <span className="text-slate-400">Avg Encrypt:</span>
            <span className="font-mono font-medium text-purple-300">
              {formatDurationMs(avgEncryptMs)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" />
            <span className="text-slate-400">Avg Decrypt:</span>
            <span className="font-mono font-medium text-cyan-300">
              {formatDurationMs(avgDecryptMs)}
            </span>
          </div>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="py-12 text-center text-xs sm:text-sm text-slate-500">
          No encryption or decryption operations recorded yet. Upload a file to capture real performance telemetry.
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {series.map((item) => {
            const isEncrypt = item.operation_type === 'ENCRYPT';
            const widthPercent = Math.max(
              6,
              Math.min(100, (Number(item.duration_ms || 0) / maxDuration) * 100)
            );

            return (
              <div key={item.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-4 sm:col-span-3 truncate text-slate-300 font-medium" title={item.file_name}>
                  {item.file_name}
                </div>
                <div className="col-span-2">
                  <span
                    className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isEncrypt
                        ? 'bg-purple-500/15 text-purple-300'
                        : 'bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {item.operation_type}
                  </span>
                </div>
                <div className="col-span-4 sm:col-span-5">
                  <div className="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isEncrypt ? 'bg-purple-500' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                </div>
                <div className="col-span-2 text-right font-mono text-slate-300">
                  {formatDurationMs(item.duration_ms)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
