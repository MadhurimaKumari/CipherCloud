import { useRef, useState } from 'react';
import { UploadCloud, FileText, X, AlertCircle } from 'lucide-react';
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_MB,
  formatBytes,
  getShortMimeLabel,
} from '../utils/formatters';

export default function FileUploadDropzone({
  selectedFile,
  validationError,
  disabled,
  onFileSelect,
  onClear,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      onFileSelect(droppedFile);
    }
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
          disabled
            ? 'border-slate-800 bg-[#0b1120]/50 opacity-60 cursor-not-allowed'
            : isDragging
            ? 'border-cyan-400 bg-cyan-500/10'
            : 'border-slate-700/80 bg-[#0b1120] hover:border-blue-500/60 hover:bg-[#0f172a]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={handleInputChange}
          disabled={disabled}
        />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 border border-blue-500/20 text-cyan-400">
          <UploadCloud className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-white">
          Drag &amp; drop a file here, or click to browse
        </h3>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
          Maximum size <span className="text-slate-200 font-medium">{MAX_FILE_SIZE_MB} MB</span> · Uploaded to backend memory buffer and encrypted before Supabase storage
        </p>
        <p className="mt-2 text-[11px] font-mono text-slate-500">
          Allowed: {ALLOWED_EXTENSIONS.join(' ')}
        </p>
      </div>

      {selectedFile && (
        <div className="rounded-xl bg-[#0f172a] border border-slate-800 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 border border-purple-500/25 text-purple-300">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{selectedFile.name}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {getShortMimeLabel(selectedFile.type)} · {selectedFile.type || 'application/octet-stream'} ·{' '}
                <span className="font-mono text-slate-300">{formatBytes(selectedFile.size)}</span>
              </p>
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Remove selected file"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {validationError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
}
