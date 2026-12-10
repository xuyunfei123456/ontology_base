export default function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const color = value >= 0.9 ? 'bg-[#15803D]' : value >= 0.7 ? 'bg-brand-6' : 'bg-[#DC2626]'
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex-1 bg-surface-divider h-1.5 overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-mono tabular-nums text-right text-ink-primary font-medium w-9">{pct}%</span>
    </div>
  )
}
