import React, { useState, useEffect, lazy, Suspense } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft } from 'lucide-react'
import { ontologyApi } from '@/api/ontologies'
import StatusBadge from '@/components/StatusBadge'
import { Button, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import InfoTab from './tabs/InfoTab'
import FilesTab from './tabs/FilesTab'
import EntitiesTab from './tabs/EntitiesTab'
import LogicTab from './tabs/LogicTab'
import ActionsTab from './tabs/ActionsTab'
import AuditTab from './tabs/AuditTab'
import CuratedDatasetsTab from './tabs/CuratedDatasetsTab'
import OntologyPublicationPanel from './OntologyPublicationPanel'

const GraphTab = lazy(() => import('./tabs/GraphTabV2'))

type Tab = 'info' | 'graph' | 'entities' | 'logic' | 'actions' | 'files' | 'extract' | 'audit' | 'curated'

class GraphErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackLabel?: string; retryLabel?: string },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode; fallbackLabel?: string; retryLabel?: string }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 p-8 text-center">
          <p className="text-[#D70015] font-medium mb-2">{this.props.fallbackLabel || 'Chart failed to load'}</p>
          <p className="text-[#D70015]/80 text-sm font-mono">{this.state.error}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => this.setState({ hasError: false, error: '' })}
            className="mt-4"
          >
            {this.props.retryLabel || 'Retry'}
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function OntologyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const initialTab = (searchParams.get('tab') as Tab) || 'info'
  const [activeTab, setActiveTab] = useState<Tab>(initialTab)

  const { data: ontology, isLoading } = useQuery({
    queryKey: ['ontology', id],
    queryFn: () => ontologyApi.get(id!),
    enabled: !!id,
  })
  const qc = useQueryClient()
  const [localStatus, setLocalStatus] = useState<string | null>(null)

  const mutating = useIsMutating()
  useEffect(() => {
    if (mutating === 0) qc.invalidateQueries({ queryKey: ['ontology', id] })
  }, [mutating, qc, id])

  if (isLoading) return <div className="p-6 text-ink-disabled text-sm">{t('common.loading')}</div>
  if (!ontology) return <div className="p-6 text-[#D70015] text-sm">Ontology not found</div>

  const status = localStatus ?? ontology.status
  const handleStatusChange = (next: string) => {
    setLocalStatus(next)
    qc.setQueryData(['ontology', id], (old: unknown) => {
      if (old && typeof old === 'object') return { ...(old as Record<string, unknown>), status: next }
      return old
    })
  }
  const invalidateList = () => {
    qc.invalidateQueries({ queryKey: ['ontologies'] })
    qc.invalidateQueries({ queryKey: ['stats'] })
    qc.invalidateQueries({ queryKey: ['ontology', id] })
  }

  const isPipelineMode = ontology.build_mode === 'pipeline_mapping'

  const tabs: { key: Tab; label: string }[] = [
    { key: 'info', label: t('ontology.tabs.info') },
    { key: 'graph', label: t('ontology.tabs.graph') },
    { key: 'entities', label: t('ontology.tabs.entities') },
    { key: 'logic', label: t('ontology.tabs.logic') },
    { key: 'actions', label: t('ontology.tabs.actions') },
    { key: 'audit', label: t('ontology.tabs.audit') },
    isPipelineMode
      ? { key: 'curated', label: t('ontology.tabs.curated') }
      : { key: 'files', label: t('ontology.tabs.files') },
  ]

  return (
    <div className="space-y-6">
      {/* ── Apple Clean Detail Header ── */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <button
            type="button"
            onClick={() => navigate('/ontologies')}
            className="inline-flex items-center gap-0.5 hover:text-brand-7 transition-colors font-medium"
          >
            <ChevronLeft size={14} strokeWidth={1.75} />
            <span>{t('ontology.back').replace(/^←\s*/, '')}</span>
          </button>
          <span className="text-ink-disabled">/</span>
          <span className="font-mono text-[11px] text-ink-disabled">{ontology.id.slice(0, 8)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
            {ontology.name}
          </h2>
          <StatusBadge status={status} />
          <span className="text-xs font-mono text-ink-secondary px-2.5 py-0.5 rounded-full bg-black/[0.045]">
            {ontology.domain} · {ontology.version}
          </span>
        </div>
      </div>

      {/* ── Publication Lifecycle Strip ── */}
      <OntologyPublicationPanel
        ontologyId={id!}
        status={status}
        isDirty={!!ontology.is_dirty}
        onStatusChange={handleStatusChange}
        onMutated={invalidateList}
      />

      {/* ── Apple Segmented Tabs (Radix UI Tabs) ── */}
      <div className="overflow-x-auto">
        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as Tab)}>
          <TabsList>
            {tabs.map(tab => (
              <TabsTrigger key={tab.key} value={tab.key}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div>
        {activeTab === 'info' && <InfoTab ontology={ontology} />}
        {activeTab === 'files' && <FilesTab ontologyId={id!} />}
        {activeTab === 'curated' && <CuratedDatasetsTab ontologyId={id!} />}
        {activeTab === 'graph' && (
          <GraphErrorBoundary fallbackLabel={t('ontology.graph_render_failed')} retryLabel={t('common.retry')}>
            <Suspense fallback={<div className="text-ink-disabled py-8 text-center text-sm">{t('common.loading')}</div>}>
              <GraphTab ontologyId={id!} />
            </Suspense>
          </GraphErrorBoundary>
        )}
        {activeTab === 'entities' && <EntitiesTab ontologyId={id!} />}
        {activeTab === 'logic' && <LogicTab ontologyId={id!} />}
        {activeTab === 'actions' && <ActionsTab ontologyId={id!} />}
        {activeTab === 'audit' && <AuditTab ontologyId={id!} />}
      </div>
    </div>
  )
}
