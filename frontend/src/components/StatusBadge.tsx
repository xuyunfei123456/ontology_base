import { useTranslation } from 'react-i18next'

const STYLE_MAP: Record<string, { badge: string; dot: string }> = {
  draft:     { badge: 'bg-black/[0.04] text-ink-secondary border-black/[0.06]', dot: 'bg-ink-disabled' },
  creating:  { badge: 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]', dot: 'bg-[#7C3AED]' },
  created:   { badge: 'bg-[#E8FAF0] text-[#15803D] border-[#BBF7D0]', dot: 'bg-[#22C55E]' },
  published: { badge: 'bg-brand-1 text-brand-7 border-brand-6/20', dot: 'bg-brand-6' },
  archived:  { badge: 'bg-[#FFF6E5] text-[#B45309] border-[#FDE68A]', dot: 'bg-[#F59E0B]' },
}

export default function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()
  const label = t(`ontology.status_${status}`, status)
  const style = STYLE_MAP[status] ?? STYLE_MAP.draft
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap shrink-0 ${style.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}
