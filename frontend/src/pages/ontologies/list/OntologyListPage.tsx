import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ontologyApi } from '@/api/ontologies'
import StatusBadge from '@/components/StatusBadge'
import ConfirmDialog from '@/components/ConfirmDialog'
import type { OntologyListItem } from '@/types/ontology'
import {
  Button,
  Card,
  Input,
  TableContainer,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui'
import {
  X,
  Plus,
  Workflow,
  Zap,
  Box,
  Network,
  LayoutGrid,
  List,
  ChevronRight,
} from 'lucide-react'

const EMPTY_ITEMS: OntologyListItem[] = []

function deleteFailureKey(detail: string | undefined): string {
  return detail === 'ONTOLOGY_BOUND_TO_AGENT' ? 'ontology.delete_failed_bound_agent'
    : detail === 'ONTOLOGY_HAS_DEPENDENT_DATA' ? 'ontology.delete_failed_dependent_data'
    : 'ontology.delete_failed_generic'
}

export default function OntologyListPage() {
  const [idFilter, setIdFilter] = useState('')
  const [nameFilter, setNameFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkConfirming, setBulkConfirming] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [bulkResult, setBulkResult] = useState<{ succeeded: number; failed: { name: string; reason: string }[] } | null>(null)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()

  const { data, isLoading } = useQuery({
    queryKey: ['ontologies'],
    queryFn: () => ontologyApi.list({ page_size: 1000 }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => ontologyApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ontologies'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setDeleteTarget(null)
      setDeleteError('')
    },
    onError: (err: unknown) => {
      const detail = (err as { detail?: string })?.detail
      setDeleteError(t(deleteFailureKey(detail)))
    },
  })

  const toggleSelected = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = (ids: string[]) => {
    setSelected(prev => (prev.size === ids.length ? new Set() : new Set(ids)))
  }

  const runBulkDelete = async () => {
    setBulkDeleting(true)
    const targets = allItems.filter(o => selected.has(o.id))
    const results = await Promise.allSettled(targets.map(o => ontologyApi.delete(o.id)))
    const failedIds = new Set<string>()
    const failed: { name: string; reason: string }[] = []
    results.forEach((res, i) => {
      if (res.status === 'rejected') {
        const detail = (res.reason as { detail?: string })?.detail
        failedIds.add(targets[i].id)
        failed.push({ name: targets[i].name, reason: t(deleteFailureKey(detail)) })
      }
    })
    qc.invalidateQueries({ queryKey: ['ontologies'] })
    qc.invalidateQueries({ queryKey: ['stats'] })
    setSelected(failedIds)
    setBulkResult({ succeeded: targets.length - failed.length, failed })
    setBulkDeleting(false)
    setBulkConfirming(false)
  }

  const allItems: OntologyListItem[] = data?.items ?? EMPTY_ITEMS

  const filteredItems = useMemo(() => {
    let list = allItems
    if (idFilter.trim())
      list = list.filter(o => o.id.toLowerCase().includes(idFilter.trim().toLowerCase()))
    if (nameFilter.trim())
      list = list.filter(o => o.name.toLowerCase().includes(nameFilter.trim().toLowerCase()))
    if (dateFrom)
      list = list.filter(o => new Date(o.created_at) >= new Date(dateFrom))
    if (dateTo)
      list = list.filter(o => new Date(o.created_at) <= new Date(dateTo + 'T23:59:59'))
    return list
  }, [allItems, idFilter, nameFilter, dateFrom, dateTo])

  const hasFilters = idFilter || nameFilter || dateFrom || dateTo
  const locale = i18n.language === 'zh' ? 'zh-CN' : 'en-US'

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">{t('ontology.title')}</h1>
          <span className="text-xs tabular-nums text-ink-disabled font-medium">
            {filteredItems.length} / {allItems.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Apple Segmented View Switcher */}
          <div className="inline-flex items-center rounded-xl bg-black/[0.05] p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-ink-primary shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <List size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex h-7 w-8 items-center justify-center rounded-lg transition-all ${
                viewMode === 'grid'
                  ? 'bg-white text-ink-primary shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <LayoutGrid size={15} strokeWidth={1.75} />
            </button>
          </div>

          <Button variant="primary" size="md" onClick={() => navigate('/ontologies/new')}>
            <Plus size={15} strokeWidth={2} />
            <span>{t('ontology.create')}</span>
          </Button>
        </div>
      </div>

      {/* ── Filter Bar Card ── */}
      <Card className="p-4 flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-ink-secondary">ID</label>
          <Input
            value={idFilter}
            onChange={e => setIdFilter(e.target.value)}
            placeholder={t('ontology.search_id')}
            className="w-44 h-8 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-ink-secondary">{t('ontology.name')}</label>
          <Input
            value={nameFilter}
            onChange={e => setNameFilter(e.target.value)}
            placeholder={t('ontology.filter_placeholder')}
            className="w-52 h-8 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-ink-secondary">{t('ontology.date_from')}</label>
          <Input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="w-40 h-8 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-ink-secondary">{t('ontology.date_to')}</label>
          <Input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="w-40 h-8 text-xs"
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setIdFilter(''); setNameFilter(''); setDateFrom(''); setDateTo('') }}
          >
            <X size={13} strokeWidth={1.75} />
            <span>{t('ontology.clear_filter')}</span>
          </Button>
        )}
        {hasFilters && (
          <span className="text-xs text-ink-disabled ml-auto self-center tabular-nums">
            {t('ontology.count_summary', { filtered: filteredItems.length, total: allItems.length })}
          </span>
        )}
      </Card>

      {/* ── Frosted Soft Bulk Action Bar ── */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-1/80 backdrop-blur-md border border-brand-6/20 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-brand-6" />
            <span className="text-xs font-medium text-brand-7">{t('ontology.selected_count', { count: selected.size })}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              {t('ontology.clear_selection')}
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setBulkConfirming(true)}>
              {t('ontology.bulk_delete')}
            </Button>
          </div>
        </div>
      )}

      {bulkResult && (
        <div className={`rounded-2xl border px-4 py-3 text-xs ${bulkResult.failed.length ? 'bg-[#FFF6E5] border-[#FDE68A] text-[#B45309]' : 'bg-[#E8FAF0] border-[#BBF7D0] text-[#15803D]'}`}>
          <p className="font-medium">{t('ontology.bulk_delete_summary', { succeeded: bulkResult.succeeded, failed: bulkResult.failed.length })}</p>
          {bulkResult.failed.map(f => (
            <p key={f.name} className="mt-1">{f.name}: {f.reason}</p>
          ))}
          <button onClick={() => setBulkResult(null)} className="underline mt-1.5 font-medium">{t('ontology.dismiss')}</button>
        </div>
      )}

      {/* ── Table View vs Card Grid View ── */}
      {viewMode === 'grid' ? (
        isLoading ? (
          <Card className="p-12 text-center text-ink-disabled text-xs">{t('common.loading')}</Card>
        ) : filteredItems.length === 0 ? (
          <Card className="p-12 text-center text-ink-disabled text-sm">
            {hasFilters ? t('ontology.no_match') : t('ontology.empty')}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredItems.map(o => (
              <Card
                key={o.id}
                className="group p-5 flex flex-col justify-between hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.has(o.id)}
                        onChange={() => toggleSelected(o.id)}
                        aria-label={t('ontology.select_row', { name: o.name })}
                      />
                      <span className="font-mono text-[11px] text-ink-disabled">{o.id.slice(0, 8)}</span>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>

                  <h3
                    onClick={() => navigate(`/ontologies/${o.id}`)}
                    className="font-semibold text-[15px] text-ink-primary group-hover:text-brand-7 cursor-pointer truncate transition-colors"
                    title={o.name}
                  >
                    {o.name}
                  </h3>
                  <p className="text-xs text-ink-secondary mt-1">{o.domain}</p>

                  <div className="mt-3.5 flex items-center gap-2">
                    {o.build_mode === 'pipeline_mapping' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-1 text-brand-7 text-[11px] font-medium">
                        <Workflow size={12} strokeWidth={1.75} /> Pipeline
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF6E5] text-[#B45309] text-[11px] font-medium">
                        <Zap size={12} strokeWidth={1.75} /> {t('ontology.build_mode_simple_llm')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-black/[0.05] flex items-center justify-between">
                  <div className="flex items-center gap-3.5 text-xs tabular-nums text-ink-secondary">
                    <span className="inline-flex items-center gap-1" title={t('ontology.col_entities')}>
                      <Box size={13} strokeWidth={1.75} className="text-ink-disabled" /> {o.entity_count ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-1" title={t('ontology.col_relations')}>
                      <Network size={13} strokeWidth={1.75} className="text-ink-disabled" /> {o.relation_count ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => navigate(`/ontologies/${o.id}`)}
                      className="inline-flex items-center gap-0.5 text-brand-7 hover:text-brand-6 text-xs font-medium"
                    >
                      {t('ontology.view')} <ChevronRight size={13} strokeWidth={1.75} />
                    </button>
                    <button
                      onClick={() => { setDeleteError(''); setDeleteTarget({ id: o.id, name: o.name }) }}
                      className="text-[#D70015] hover:underline text-xs"
                    >
                      {t('ontology.delete')}
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <TableContainer>
          <Table className="table-fixed">
            <colgroup>
              <col className="w-10" />
              <col className="w-24" />
              <col className="w-56" />
              <col className="w-24" />
              <col className="w-32" />
              <col className="w-16" />
              <col className="w-16" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-28" />
            </colgroup>
            <TableHeader>
              <tr>
                <TableHead>
                  <input
                    type="checkbox"
                    checked={filteredItems.length > 0 && filteredItems.every(o => selected.has(o.id))}
                    onChange={() => toggleSelectAll(filteredItems.map(o => o.id))}
                    aria-label={t('ontology.select_all')}
                  />
                </TableHead>
                {['ID', t('ontology.name'), t('ontology.domain'), t('ontology.build_mode'), t('ontology.col_entities'), t('ontology.col_relations'), t('ontology.status'), t('ontology.created_at'), t('ontology.actions')].map(h => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </tr>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <tr><TableCell colSpan={10} className="text-center py-10 text-ink-disabled text-xs">{t('common.loading')}</TableCell></tr>
              ) : filteredItems.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selected.has(o.id)}
                      onChange={() => toggleSelected(o.id)}
                      aria-label={t('ontology.select_row', { name: o.name })}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-ink-disabled" title={o.id}>{o.id.slice(0, 8)}</TableCell>
                  <TableCell className="font-medium text-ink-primary truncate" title={o.name}>{o.name}</TableCell>
                  <TableCell className="text-xs text-ink-secondary truncate" title={o.domain}>{o.domain}</TableCell>
                  <TableCell>
                    {o.build_mode === 'pipeline_mapping' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-1 text-brand-7 text-[11px] font-medium whitespace-nowrap">
                        <Workflow size={12} strokeWidth={1.75} /> Pipeline
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF6E5] text-[#B45309] text-[11px] font-medium whitespace-nowrap">
                        <Zap size={12} strokeWidth={1.75} /> {t('ontology.build_mode_simple_llm')}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums text-right text-xs">{o.entity_count ?? 0}</TableCell>
                  <TableCell className="tabular-nums text-right text-xs">{o.relation_count ?? 0}</TableCell>
                  <TableCell className="whitespace-nowrap"><StatusBadge status={o.status} /></TableCell>
                  <TableCell className="text-ink-secondary text-xs tabular-nums whitespace-nowrap">{new Date(o.created_at).toLocaleDateString(locale)}</TableCell>
                  <TableCell className="space-x-3 whitespace-nowrap">
                    <button
                      onClick={() => navigate(`/ontologies/${o.id}`)}
                      className="text-brand-7 hover:text-brand-6 hover:underline text-xs font-medium"
                    >
                      {t('ontology.view')}
                    </button>
                    <button
                      onClick={() => { setDeleteError(''); setDeleteTarget({ id: o.id, name: o.name }) }}
                      className="text-[#D70015] hover:underline text-xs"
                    >
                      {t('ontology.delete')}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!isLoading && filteredItems.length === 0 && (
            <p className="text-center text-ink-disabled py-12 text-sm">
              {hasFilters ? t('ontology.no_match') : t('ontology.empty')}
            </p>
          )}
        </TableContainer>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('ontology.confirm_delete')}
        message={t('ontology.confirm_delete_msg', { name: deleteTarget?.name })}
        error={deleteError}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        onCancel={() => { setDeleteTarget(null); setDeleteError('') }}
      />

      <ConfirmDialog
        open={bulkConfirming}
        title={t('ontology.confirm_bulk_delete')}
        message={t('ontology.confirm_bulk_delete_msg', { count: selected.size })}
        confirmLabel={bulkDeleting ? t('ontology.deleting') : t('ontology.confirm')}
        onConfirm={runBulkDelete}
        onCancel={() => setBulkConfirming(false)}
      />
    </div>
  )
}
