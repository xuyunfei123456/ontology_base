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

interface Row {
  pipelineId: string
  pipelineName: string
  domain: string
  curatedId: string
  curatedName: string
  curatedStatus: string
}

const STATUS_ICON = (status: string) => {
  if (status === 'approved') return <CheckCircle size={13} className="text-green-500" />
  if (status === 'rejected') return <AlertTriangle size={13} className="text-red-400" />
  return <Clock size={13} className="text-yellow-400" />
}

const STATUS_STYLE: Record<string, string> = {
  pending_review: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  approved:       'bg-green-50 text-green-700 border-green-200',
  rejected:       'bg-red-50 text-red-600 border-red-200',
}

export default function StructuredDataPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [curated, setCurated] = useState<CuratedDataset[]>([])
  const [loading, setLoading] = useState(true)
  const [pipelineFilter, setPipelineFilter] = useState('')
  const [curatedFilter, setCuratedFilter] = useState('')

  // Panel state
  const [panelRow, setPanelRow] = useState<Row | null>(null)

  // Quick approve
  const [approvingId, setApprovingId] = useState<string | null>(null)

  // Quick delete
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

  // Join all live curated datasets with their producing pipelines so /data overview
  // and /data/structured always show the exact same live datasets (including earlier runs).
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

  if (loading) return <p className="text-gray-400 text-sm p-6">{t('common.loading')}</p>

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{t('data.structured_title')}</h2>
        <p className="text-sm text-gray-400 mt-0.5">{t('data.structured_subtitle')}</p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={pipelineFilter}
            onChange={e => setPipelineFilter(e.target.value)}
            placeholder={t('data.filter_pipeline')}
            className="pl-8 pr-7 py-1.5 border rounded-lg text-sm w-60"
          />
          {pipelineFilter && (
            <button onClick={() => setPipelineFilter('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black">
              <X size={12} />
            </button>
          )}
        </div>
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={curatedFilter}
            onChange={e => setCuratedFilter(e.target.value)}
            placeholder={t('data.filter_curated')}
            className="pl-8 pr-7 py-1.5 border rounded-lg text-sm w-60"
          />
          {curatedFilter && (
            <button onClick={() => setCuratedFilter('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black">
              <X size={12} />
            </button>
          )}
        </div>
        <span className="text-xs text-gray-400 self-center">{t('data.row_count_summary', { count: filtered.length })}</span>
      </div>

      {/* Table */}
      {allRows.length === 0 ? (
        <div className="border-2 border-dashed rounded-xl p-12 text-center text-gray-400">
          <p className="text-sm font-medium">{t('data.empty')}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border rounded-xl p-8 text-center text-gray-400 text-sm">{t('data.no_match')}</div>
      ) : (
        <div className="border rounded-xl overflow-hidden bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 text-xs">{t('data.col_pipeline_id')}</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 text-xs">{t('data.col_pipeline_name')}</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 text-xs">{t('data.col_domain')}</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 text-xs">{t('data.col_curated_name')}</th>
                <th className="text-left px-4 py-2.5 font-medium text-gray-600 text-xs">{t('data.col_curated_status')}</th>
                <th className="px-4 py-2.5 text-gray-600 text-xs text-right">{t('data.col_actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((row, idx) => (
                <tr
                  key={`${row.pipelineId}-${row.curatedId}-${idx}`}
                  onClick={() => row.curatedId && setPanelRow(row)}
                  className={`transition-colors ${row.curatedId ? 'cursor-pointer hover:bg-gray-50' : 'opacity-60'}`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-gray-400" title={row.pipelineId}>
                    {row.pipelineId.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-800 max-w-[160px] truncate">
                    {row.pipelineName}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{row.domain}</td>
                  <td className="px-4 py-3 text-xs text-gray-700 max-w-[200px] truncate" title={row.curatedName}>
                    {row.curatedName}
                  </td>
                  <td className="px-4 py-3">
                    {row.curatedStatus ? (
                      <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded border ${STATUS_STYLE[row.curatedStatus] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                        {STATUS_ICON(row.curatedStatus)}
                        {row.curatedStatus === 'pending_review' ? t('data.status_pending')
                          : row.curatedStatus === 'approved' ? t('data.status_approved')
                          : row.curatedStatus === 'rejected' ? t('data.status_rejected')
                          : row.curatedStatus}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-1 justify-end">
                      {/* 快捷批准 */}
                      {row.curatedId && row.curatedStatus !== 'approved' && (
                        <button
                          onClick={e => handleQuickApprove(e, row)}
                          disabled={approvingId === row.curatedId}
                          className="p-1.5 rounded hover:bg-green-50 text-gray-400 hover:text-green-600 disabled:opacity-50"
                          title={t('data.approve_title')}
                        >
                          {approvingId === row.curatedId
                            ? <Loader2 size={13} className="animate-spin" />
                            : <CheckCircle size={13} />}
                        </button>
                      )}

                      {/* 打开 Pipeline */}
                      <button
                        onClick={() => navigate(`/data/pipelines/${row.pipelineId}`)}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-black"
                        title={t('data.open_pipeline')}
                      >
                        <ExternalLink size={13} />
                      </button>

                      {/* 快捷删除 */}
                      {row.curatedId && (
                        <button
                          onClick={() => setDeleteRow(row)}
                          className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500"
                          title={t('data.delete_title')}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail panel */}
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

      {/* Quick delete confirm */}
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
