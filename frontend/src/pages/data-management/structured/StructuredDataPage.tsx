import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Search, CheckCircle, AlertTriangle, Clock,
  ExternalLink, X, Loader2, Trash2,
} from 'lucide-react'
import pipelinesApi, { type Pipeline } from '@/api/v2/pipelines'
import curatedApi from '@/api/v2/curated'
import type { CuratedDataset } from '@/api/v2/curated'
import CuratedDetailPanel from './CuratedDetailPanel'
import ConfirmDialog from '@/components/ConfirmDialog'
import {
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

interface Row {
  pipelineId: string
  pipelineName: string
  domain: string
  curatedId: string
  curatedName: string
  curatedStatus: string
}

const STATUS_ICON = (status: string) => {
  if (status === 'approved') return <CheckCircle size={13} strokeWidth={1.75} className="text-[#1A7F37]" />
  if (status === 'rejected') return <AlertTriangle size={13} strokeWidth={1.75} className="text-[#D70015]" />
  return <Clock size={13} strokeWidth={1.75} className="text-[#B25000]" />
}

const STATUS_STYLE: Record<string, string> = {
  pending_review: 'bg-[#FF9500]/[0.12] text-[#B25000]',
  approved:       'bg-[#34C759]/[0.12] text-[#1A7F37]',
  rejected:       'bg-[#FF3B30]/[0.1] text-[#D70015]',
}

export default function StructuredDataPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [curated, setCurated] = useState<CuratedDataset[]>([])
  const [loading, setLoading] = useState(true)
  const [pipelineFilter, setPipelineFilter] = useState('')
  const [curatedFilter, setCuratedFilter] = useState('')

  const [panelRow, setPanelRow] = useState<Row | null>(null)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [deleteRow, setDeleteRow] = useState<Row | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = () => {
    Promise.all([
      pipelinesApi.list(),
      curatedApi.list() as Promise<CuratedDataset[]>,
    ]).then(([pls, cur]) => {
      setPipelines(Array.isArray(pls) ? pls : [])
      setCurated(Array.isArray(cur) ? cur : [])
    }).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const allRows = useMemo<Row[]>(() => {
    const pipelineById = new Map(pipelines.map(pl => [pl.id, pl]))
    const pipelineByCuratedId = new Map<string, Pipeline>()
    pipelines.forEach(pl => {
      (pl.target_curated_ids ?? []).forEach(cid => {
        if (!pipelineByCuratedId.has(cid)) pipelineByCuratedId.set(cid, pl)
      })
    })

    const rows: Row[] = []
    const matchedPipelineIds = new Set<string>()

    curated.forEach(c => {
      const pl =
        (c.produced_by_pipeline_id ? pipelineById.get(c.produced_by_pipeline_id) : undefined)
        ?? pipelineByCuratedId.get(c.id)
        ?? pipelines.find(p => c.name.startsWith(p.name))
      if (pl) {
        matchedPipelineIds.add(pl.id)
        rows.push({
          pipelineId: pl.id,
          pipelineName: pl.name,
          domain: pl.domain || t('data.domain_general'),
          curatedId: c.id,
          curatedName: c.name,
          curatedStatus: c.status || 'pending_review',
        })
      } else {
        rows.push({
          pipelineId: c.produced_by_pipeline_id || '',
          pipelineName: '—',
          domain: t('data.domain_general'),
          curatedId: c.id,
          curatedName: c.name,
          curatedStatus: c.status || 'pending_review',
        })
      }
    })

    pipelines.forEach(pl => {
      if (!matchedPipelineIds.has(pl.id)) {
        rows.push({
          pipelineId: pl.id,
          pipelineName: pl.name,
          domain: pl.domain || t('data.domain_general'),
          curatedId: '',
          curatedName: '—',
          curatedStatus: '',
        })
      }
    })

    return rows
  }, [pipelines, curated, t])

  const filtered = useMemo(() => {
    const pq = pipelineFilter.toLowerCase()
    const cq = curatedFilter.toLowerCase()
    return allRows.filter(r => {
      if (pq && !r.pipelineName.toLowerCase().includes(pq) && !r.pipelineId.toLowerCase().includes(pq)) return false
      if (cq && !r.curatedName.toLowerCase().includes(cq) && !r.curatedId.toLowerCase().includes(cq)) return false
      return true
    })
  }, [allRows, pipelineFilter, curatedFilter])

  const handleStatusChange = (id: string, newStatus: string) => {
    setCurated(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c))
    if (panelRow?.curatedId === id) setPanelRow(r => r ? { ...r, curatedStatus: newStatus } : r)
  }

  const handleDeleted = (id: string) => {
    setCurated(prev => prev.filter(c => c.id !== id))
    setPipelines(prev => prev.map(pl => ({
      ...pl,
      target_curated_ids: (pl.target_curated_ids ?? []).filter(cid => cid !== id),
    })))
    setPanelRow(null)
    setDeleteRow(null)
  }

  const handleQuickApprove = async (e: React.MouseEvent, row: Row) => {
    e.stopPropagation()
    if (!row.curatedId) return
    setApprovingId(row.curatedId)
    try {
      await curatedApi.approve(row.curatedId)
      handleStatusChange(row.curatedId, 'approved')
    } finally { setApprovingId(null) }
  }

  const handleQuickDelete = async () => {
    if (!deleteRow?.curatedId || deleting) return
    setDeleting(true)
    try {
      await curatedApi.delete(deleteRow.curatedId)
      handleDeleted(deleteRow.curatedId)
    } catch {
      setDeleteRow(null)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <p className="text-ink-disabled text-sm p-6">{t('common.loading')}</p>

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
          {t('data.structured_title')}
        </h2>
        <p className="text-[13px] text-ink-secondary mt-1">{t('data.structured_subtitle')}</p>
      </div>

      {/* Filters */}
      <Card className="p-3.5 flex gap-3 flex-wrap items-center">
        <div className="relative">
          <Search size={14} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-disabled pointer-events-none" />
          <Input
            value={pipelineFilter}
            onChange={e => setPipelineFilter(e.target.value)}
            placeholder={t('data.filter_pipeline')}
            className="h-8 pl-8 pr-7 text-xs w-60"
          />
          {pipelineFilter && (
            <button
              type="button"
              onClick={() => setPipelineFilter('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-disabled hover:text-ink-primary"
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          )}
        </div>
        <div className="relative">
          <Search size={14} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-disabled pointer-events-none" />
          <Input
            value={curatedFilter}
            onChange={e => setCuratedFilter(e.target.value)}
            placeholder={t('data.filter_curated')}
            className="h-8 pl-8 pr-7 text-xs w-60"
          />
          {curatedFilter && (
            <button
              type="button"
              onClick={() => setCuratedFilter('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-disabled hover:text-ink-primary"
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          )}
        </div>
        <span className="text-xs tabular-nums text-ink-disabled ml-auto">
          {t('data.row_count_summary', { count: filtered.length })}
        </span>
      </Card>

      {/* Table */}
      {allRows.length === 0 ? (
        <Card className="p-14 text-center text-ink-disabled">
          <p className="text-sm font-medium">{t('data.empty')}</p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-ink-disabled text-sm">{t('data.no_match')}</Card>
      ) : (
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t('data.col_pipeline_id')}</TableHead>
                <TableHead>{t('data.col_pipeline_name')}</TableHead>
                <TableHead>{t('data.col_domain')}</TableHead>
                <TableHead>{t('data.col_curated_name')}</TableHead>
                <TableHead>{t('data.col_curated_status')}</TableHead>
                <TableHead className="text-right">{t('data.col_actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row, idx) => (
                <TableRow
                  key={`${row.pipelineId}-${row.curatedId}-${idx}`}
                  onClick={() => row.curatedId && setPanelRow(row)}
                  className={row.curatedId ? 'cursor-pointer' : 'opacity-60'}
                >
                  <TableCell className="font-mono text-xs text-ink-disabled" title={row.pipelineId}>
                    {row.pipelineId.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-medium text-ink-primary max-w-[160px] truncate">
                    {row.pipelineName}
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary">{row.domain}</TableCell>
                  <TableCell className="text-xs text-ink-primary max-w-[200px] truncate" title={row.curatedName}>
                    {row.curatedName}
                  </TableCell>
                  <TableCell>
                    {row.curatedStatus ? (
                      <span className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-medium ${STATUS_STYLE[row.curatedStatus] || 'bg-black/[0.04] text-ink-secondary'}`}>
                        {STATUS_ICON(row.curatedStatus)}
                        {row.curatedStatus === 'pending_review' ? t('data.status_pending')
                          : row.curatedStatus === 'approved' ? t('data.status_approved')
                          : row.curatedStatus === 'rejected' ? t('data.status_rejected')
                          : row.curatedStatus}
                      </span>
                    ) : (
                      <span className="text-xs text-ink-disabled">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-1 justify-end">
                      {row.curatedId && row.curatedStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={e => handleQuickApprove(e, row)}
                          disabled={approvingId === row.curatedId}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#34C759]/[0.12] text-ink-disabled hover:text-[#1A7F37] disabled:opacity-50 transition-colors"
                          title={t('data.approve_title')}
                        >
                          {approvingId === row.curatedId
                            ? <Loader2 size={14} className="animate-spin" />
                            : <CheckCircle size={14} strokeWidth={1.75} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(`/data/pipelines/${row.pipelineId}`)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-brand-6/[0.08] text-ink-disabled hover:text-brand-7 transition-colors"
                        title={t('data.open_pipeline')}
                      >
                        <ExternalLink size={14} strokeWidth={1.75} />
                      </button>
                      {row.curatedId && (
                        <button
                          type="button"
                          onClick={() => setDeleteRow(row)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FF3B30]/[0.08] text-ink-disabled hover:text-[#D70015] transition-colors"
                          title={t('data.delete_title')}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {panelRow && (
        <CuratedDetailPanel
          datasetId={panelRow.curatedId}
          datasetName={panelRow.curatedName}
          datasetStatus={panelRow.curatedStatus}
          pipelineName={panelRow.pipelineName}
          onClose={() => setPanelRow(null)}
          onStatusChange={handleStatusChange}
          onDeleted={handleDeleted}
        />
      )}

      <ConfirmDialog
        open={!!deleteRow}
        title={t('data.delete_dataset_title')}
        message={t('data.delete_dataset_msg', { name: deleteRow?.curatedName })}
        confirmLabel={deleting ? t('data.deleting') : t('common.confirm_delete')}
        onConfirm={handleQuickDelete}
        onCancel={() => setDeleteRow(null)}
      />
    </div>
  )
}
