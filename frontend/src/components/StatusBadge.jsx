export default function StatusBadge({ value }) {
  const normalized = String(value || '').toUpperCase();

  const styles = {
    ENCRYPTED: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    SUCCESS: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    CORRUPTED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    FAILED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    UPLOAD: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    ENCRYPT: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
    DECRYPT: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    DELETE: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    UPLOAD_FAILED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    ENCRYPT_FAILED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    DECRYPT_FAILED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    DELETE_FAILED: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${
        styles[normalized] || 'bg-slate-800 text-slate-300 border-slate-700'
      }`}
    >
      {normalized}
    </span>
  );
}
