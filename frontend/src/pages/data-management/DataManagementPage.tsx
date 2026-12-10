import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle,
  AlertTriangle,
  Clock,
  FileEdit,
  Workflow,
  Table2,
  ChevronRight,
} from 'lucide-react'
import pipelinesApi, { type Pipeline } from '@/api/v2/pipelines'
import { apiClientV2 } from '@/api/client'
import SourceQuarantinePanel from './SourceQuarantinePanel'
import { Card } from '@/components/ui'

interface CuratedDataset {
  id: string
  name: string
  status: string
  row_count: number | null
}

const PIPELINE_STATUS_STYLE: Record<string, string> = {
  draft:     'bg-black/[0.04] text-ink-secondary',
  editing:   'bg-brand-6/[0.1] text-brand-7',
  running:   'bg-[#FF9500]/[0.12] text-[#B25000]',
  failed:    'bg-[#FF3B30]/[0.1] text-[#D70015]',
  published: 'bg-[#34C759]/[0.12] text-[#1A7F37]',
}

const CURATED_STATUS_ICON = (status: string) => {
  if (status === 'approved') return <CheckCircle size={14} strokeWidth={1.75} className="text-[#1A7F37]" />
  if (status === 'rejected') return <AlertTriangle size={14} strokeWidth={1.75} className="text-[#D70015]" />
  return <Clock size={14} strokeWidth={1.75} className="text-[#B25000]" />
}

export default function DataManagementPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [curated, setCurated] = useState<CuratedDataset[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      pipelinesApi.list(),
      apiClientV2.get<CuratedDataset[]>('/curated'),
    ]).then(([pls, cur]) => {
      setPipelines(Array.isArray(pls) ? pls : [])
      setCurated(Array.isArray(cur) ? cur : [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const pipelineByStatus = pipelines.reduce<Record<string, number>>((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1
    return acc
  }, {})

  const curatedByStatus = curated.reduce<Record<string, number>>((acc, c) => {
    const k = c.status === 'approved' ? 'approved' : c.status === 'rejected' ? 'rejected' : 'pending_review'
    acc[k] = (acc[k] || 0) + 1
    return acc
  }, {})

  const pipelineStatusLabel: Record<string, string> = {
    draft: t('data.status_draft'), editing: t('data.status_editing'), running: t('data.status_running'),
    failed: t('data.status_failed'), published: t('data.status_published'),
  }

  if (loading) return <p className="text-ink-disabled text-sm p-6">{t('common.loading')}</p>

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
          {t('data.title')}
        </h2>
        <p className="text-[13px] text-ink-secondary mt-1">{t('data.subtitle')}</p>
      </div>

      <SourceQuarantinePanel />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pipeline overview */}
        <Card className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-6/[0.09] text-brand-6 shrink-0">
                <Workflow size={19} strokeWidth={1.75} />
              </span>
              <div>
                <h3 className="font-semibold text-[15px] text-ink-primary">{t('data.pipeline_overview')}</h3>
                <p className="text-xs text-ink-secondary">{t('data.total_pipelines')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/data/pipelines')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-7 hover:text-brand-6 transition-colors"
            >
              <span>{t('data.go_pipelines')}</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-baseline gap-2.5 pb-4 border-b border-black/[0.06]">
            <span className="text-4xl font-semibold tabular-nums tracking-tight text-ink-primary">{pipelines.length}</span>
            <span className="text-xs text-ink-secondary">{t('data.total_pipelines')}</span>
          </div>

          {pipelines.length === 0 ? (
            <p className="text-xs text-ink-disabled py-2">{t('data.no_pipelines')}</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(pipelineByStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between text-xs">
                  <span className={`px-2.5 py-0.5 rounded-full font-medium ${PIPELINE_STATUS_STYLE[status] || PIPELINE_STATUS_STYLE.draft}`}>
                    {pipelineStatusLabel[status] || status}
                  </span>
                  <span className="tabular-nums font-semibold text-ink-primary">{count}</span>
                </div>
              ))}
            </div>
          )}

          {pipelines.length > 0 && (
            <div className="border-t border-black/[0.06] pt-3 space-y-0.5">
              {pipelines.slice(0, 4).map(p => (
                <div
                  key={p.id}
                  onClick={() => navigate(`/data/pipelines/${p.id}`)}
                  className="flex items-center gap-2.5 text-xs cursor-pointer rounded-xl hover:bg-brand-6/[0.04] -mx-2 px-2.5 py-2 transition-colors"
                >
                  <FileEdit size={13} strokeWidth={1.75} className="text-ink-disabled shrink-0" />
                  <span className="flex-1 truncate font-medium text-ink-primary">{p.name}</span>
                  <span className="text-ink-disabled">{p.domain || t('data.domain_general')}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Curated dataset overview */}
        <Card className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-plum-6/[0.09] text-plum-6 shrink-0">
                <Table2 size={19} strokeWidth={1.75} />
              </span>
              <div>
                <h3 className="font-semibold text-[15px] text-ink-primary">{t('data.curated_overview')}</h3>
                <p className="text-xs text-ink-secondary">{t('data.total_curated')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/data/structured')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-7 hover:text-brand-6 transition-colors"
            >
              <span>{t('data.go_structured')}</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-baseline gap-2.5 pb-4 border-b border-black/[0.06]">
            <span className="text-4xl font-semibold tabular-nums tracking-tight text-ink-primary">{curated.length}</span>
            <span className="text-xs text-ink-secondary">{t('data.total_curated')}</span>
          </div>

          {curated.length === 0 ? (
            <p className="text-xs text-ink-disabled py-2">{t('data.no_curated')}</p>
          ) : (
            <div className="space-y-2">
              {[
                ['pending_review', t('data.status_pending')],
                ['approved', t('data.status_approved')],
                ['rejected', t('data.status_rejected')],
              ].map(([key, label]) =>
                curatedByStatus[key] ? (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      {CURATED_STATUS_ICON(key)}
                      <span className="text-ink-secondary">{label}</span>
                    </div>
                    <span className="tabular-nums font-semibold text-ink-primary">{curatedByStatus[key]}</span>
                  </div>
                ) : null
              )}
            </div>
          )}

          {curated.length > 0 && (
            <div className="border-t border-black/[0.06] pt-3 space-y-0.5">
              {curated.slice(0, 4).map(c => (
                <div
                  key={c.id}
                  onClick={() => navigate('/data/structured')}
                  className="flex items-center gap-2.5 text-xs cursor-pointer rounded-xl hover:bg-brand-6/[0.04] -mx-2 px-2.5 py-2 transition-colors"
                >
                  {CURATED_STATUS_ICON(c.status)}
                  <span className="flex-1 truncate font-medium text-ink-primary">{c.name}</span>
                  {c.row_count != null && (
                    <span className="text-ink-disabled tabular-nums">{t('curatedMapping.rows_suffix', { count: c.row_count })}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
