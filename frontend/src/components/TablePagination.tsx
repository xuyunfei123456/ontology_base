import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

export interface TablePaginationProps {
  page: number
  pageSize: number
  total: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}

function buildPageNumbers(current: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  const pages: (number | 'ellipsis')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)
  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < totalPages - 1) pages.push('ellipsis')
  pages.push(totalPages)
  return pages
}

export default function TablePagination({
  page,
  pageSize,
  total,
  pageSizeOptions = [10, 20, 50, 100],
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const { t } = useTranslation()
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const startIdx = total === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endIdx = Math.min(total, safePage * pageSize)
  const pageNumbers = buildPageNumbers(safePage, totalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-black/[0.06] bg-[#FAFAFC] text-xs text-ink-secondary">
      <div className="flex items-center gap-4">
        <span className="tabular-nums text-xs text-ink-secondary">
          {t('common.pagination_total', { total, start: startIdx, end: endIdx })}
        </span>
        <label className="flex items-center gap-1.5">
          <span>{t('common.pagination_per_page')}</span>
          <select
            value={pageSize}
            onChange={e => onPageSizeChange(Number(e.target.value))}
            aria-label={t('common.pagination_per_page')}
            className="border border-black/[0.1] rounded-lg px-2 py-1 bg-white text-xs text-ink-primary focus:border-brand-6"
          >
            {pageSizeOptions.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label={t('common.pagination_prev')}
          className="inline-flex items-center gap-0.5 h-7 px-2.5 rounded-lg border border-black/[0.08] bg-white text-ink-primary hover:bg-black/[0.03] transition-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft size={13} strokeWidth={1.75} />
          <span>{t('common.pagination_prev')}</span>
        </button>

        {pageNumbers.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-ink-disabled">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? 'page' : undefined}
              className={cn(
                'min-w-[28px] h-7 px-2 rounded-lg text-center tabular-nums transition-colors',
                item === safePage
                  ? 'bg-brand-6 text-white font-semibold shadow-[0_1px_2px_rgba(161,0,255,0.3)]'
                  : 'bg-white border border-black/[0.08] text-ink-primary hover:bg-brand-6/[0.08] hover:text-brand-7',
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label={t('common.pagination_next')}
          className="inline-flex items-center gap-0.5 h-7 px-2.5 rounded-lg border border-black/[0.08] bg-white text-ink-primary hover:bg-black/[0.03] transition-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <span>{t('common.pagination_next')}</span>
          <ChevronRight size={13} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  )
}
