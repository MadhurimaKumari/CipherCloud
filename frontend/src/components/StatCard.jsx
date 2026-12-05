export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'cyan',
}) {
  const accentMap = {
    cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  };

  return (
    <div className="rounded-2xl bg-[#0b1120] border border-slate-800/80 p-5 hover:border-slate-700/90 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={`rounded-xl border p-2.5 ${accentMap[accent] || accentMap.cyan}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
