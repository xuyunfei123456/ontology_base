import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { useTranslation } from 'react-i18next'
import StatusBadge from '@/components/StatusBadge'
import { Button, Card, CardHeader, CardTitle, CardContent } from '@/components/ui'
import {
  Network,
  Box,
  GitBranch,
  Zap,
  ChevronRight,
  Workflow,
  Sparkles,
  Plus,
} from 'lucide-react'

interface RecentOntology {
  id: string
  name: string
  domain: string
  status: string
  entity_count: number
  logic_count: number
  action_count: number
  updated_at: string
}

interface Stats {
  ontology_count: number
  entity_count: number
  logic_count: number
  action_count: number
  recent_ontologies: RecentOntology[]
  domain_counts: Record<string, number>
  status_counts: Record<string, number>
}

const DOMAIN_COLORS: Record<string, string> = {
  '供应链': 'bg-brand-6',
  '医疗': 'bg-plum-6',
  '财务': 'bg-brand-7',
  '法律': 'bg-brand-5',
  '教育': 'bg-plum-5',
  '其他': 'bg-ink-disabled',
}

export default function OverviewPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { data, isLoading } = useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: () => apiClient.get<Stats>('/overview/stats'),
  })

  if (isLoading) return <p className="text-ink-disabled p-6 text-sm">{t('common.loading')}</p>

  const domainEntries = Object.entries(data?.domain_counts ?? {}).sort((a, b) => b[1] - a[1])
  const maxDomainCount = Math.max(...domainEntries.map(([, v]) => v), 1)
  const totalDomainCount = domainEntries.reduce((sum, [, v]) => sum + v, 0) || 1
  const statusEntries = Object.entries(data?.status_counts ?? {})
  const totalOntologies = data?.ontology_count ?? 0
  const locale = i18n.language === 'zh' ? 'zh-CN' : 'en-US'
  const isZh = i18n.language === 'zh'

  const secondaryMetrics = [
    {
      key: 'entity_count' as const,
      label: t('overview.entity_count'),
      value: data?.entity_count ?? 0,
      Icon: Box,
      iconBg: 'bg-brand-6/[0.09] text-brand-6',
    },
    {
      key: 'logic_count' as const,
      label: t('overview.logic_count'),
      value: data?.logic_count ?? 0,
      Icon: GitBranch,
      iconBg: 'bg-plum-6/[0.09] text-plum-6',
    },
    {
      key: 'action_count' as const,
      label: t('overview.action_count'),
      value: data?.action_count ?? 0,
      Icon: Zap,
      iconBg: 'bg-brand-5/[0.11] text-brand-7',
    },
  ]

  return (
    <div className="space-y-7">
      {/* ── Apple-style Clean Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink-primary leading-tight">
            {t('overview.title')}
          </h1>
          <p className="text-[13px] text-ink-secondary mt-1">
            {isZh ? '知识本体资产、数据管道与智能体运行概览' : 'Overview of ontology assets, data pipelines, and agents'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => navigate('/data/pipelines')}>
            <Workflow size={15} strokeWidth={1.75} className="text-ink-secondary" />
            <span>{t('nav.data_pipelines')}</span>
          </Button>
          <Button variant="secondary" size="md" onClick={() => navigate('/agents')}>
            <Sparkles size={15} strokeWidth={1.75} className="text-brand-6" />
            <span>{t('nav.agents', '智能体')}</span>
          </Button>
          <Button variant="primary" size="md" onClick={() => navigate('/ontologies/new')}>
            <Plus size={15} strokeWidth={2} />
            <span>{t('ontology.create')}</span>
          </Button>
        </div>
      </div>

      {/* ── Luminous Apple Bento KPI Grid (Light, Airy, No Heavy Black Blocks) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Featured Ontology Count Card */}
        <Card className="relative overflow-hidden p-5 flex flex-col justify-between bg-gradient-to-br from-white via-white to-brand-1/60 border-brand-6/[0.14]">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-6 text-white shadow-[0_4px_12px_rgba(161,0,255,0.28)]">
              <Network size={19} strokeWidth={1.75} />
            </span>
            <button
              type="button"
              onClick={() => navigate('/ontologies')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-7 hover:text-brand-6 transition-colors"
            >
              <span>{isZh ? '全部' : 'All'}</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5">
            <p className="text-4xl font-semibold tabular-nums tracking-tight text-ink-primary leading-none">
              {totalOntologies}
            </p>
            <p className="text-[13px] text-ink-secondary mt-2 font-medium">{t('overview.ontology_count')}</p>
          </div>

          {statusEntries.length > 0 && (
            <div className="mt-4 pt-3 border-t border-black/[0.06] flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-secondary">
              {statusEntries.map(([status, count]) => (
                <span key={status} className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-6" />
                  <span>{t(`ontology.status_${status}`, status)}</span>
                  <span className="text-ink-primary font-semibold tabular-nums">{count}</span>
                </span>
              ))}
            </div>
          )}
        </Card>

        {/* Secondary 3 Metric Cards */}
        {secondaryMetrics.map(({ key, label, value, Icon, iconBg }) => (
          <Card key={key} className="p-5 flex flex-col justify-between hover:shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition-shadow">
            <div className="flex items-start justify-between">
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${iconBg}`}>
                <Icon size={19} strokeWidth={1.75} />
              </span>
            </div>

            <div className="mt-6">
              <p className="text-4xl font-semibold tabular-nums tracking-tight text-ink-primary leading-none">
                {value}
              </p>
              <p className="text-[13px] text-ink-secondary mt-2 font-medium">{label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* ── Main Content Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Recent Ontologies */}
        <Card className="lg:col-span-8 overflow-hidden">
          <CardHeader>
            <CardTitle>{t('overview.recent_updated')}</CardTitle>
            <button
              type="button"
              onClick={() => navigate('/ontologies')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-7 hover:text-brand-6 transition-colors"
            >
              <span>{isZh ? '查看全部' : 'View all'}</span>
              <ChevronRight size={14} strokeWidth={1.75} />
            </button>
          </CardHeader>

          {(data?.recent_ontologies ?? []).length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2.5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.04] text-ink-disabled mx-auto">
                <Network size={22} strokeWidth={1.75} />
              </span>
              <p className="text-ink-disabled text-sm">{t('overview.empty')}</p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.05]">
              {(data?.recent_ontologies ?? []).map((o) => (
                <div
                  key={o.id}
                  onClick={() => navigate(`/ontologies/${o.id}`)}
                  className="group px-5 py-3.5 flex items-center gap-4 cursor-pointer hover:bg-brand-6/[0.03] transition-colors"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-6/[0.07] text-brand-6 shrink-0">
                    <Network size={16} strokeWidth={1.75} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-ink-primary group-hover:text-brand-7 transition-colors truncate">
                        {o.name}
                      </span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5">{o.domain}</p>
                  </div>

                  <div className="hidden sm:flex items-center gap-3.5 text-xs tabular-nums text-ink-secondary shrink-0">
                    <span className="inline-flex items-center gap-1" title={t('overview.entities_label')}>
                      <Box size={13} strokeWidth={1.75} className="text-ink-disabled" />
                      {o.entity_count}
                    </span>
                    <span className="inline-flex items-center gap-1" title={t('overview.logic_label')}>
                      <GitBranch size={13} strokeWidth={1.75} className="text-ink-disabled" />
                      {o.logic_count}
                    </span>
                    <span className="inline-flex items-center gap-1" title={t('overview.actions_label')}>
                      <Zap size={13} strokeWidth={1.75} className="text-ink-disabled" />
                      {o.action_count}
                    </span>
                  </div>

                  <span className="text-xs text-ink-disabled shrink-0 hidden md:block w-24 text-right tabular-nums">
                    {o.updated_at ? new Date(o.updated_at).toLocaleDateString(locale) : '—'}
                  </span>

                  <ChevronRight
                    size={15}
                    strokeWidth={1.75}
                    className="text-ink-disabled group-hover:text-brand-6 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Right 4 Cols: Domain Distribution & Lifecycle */}
        <div className="lg:col-span-4 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{t('overview.domain_dist')}</CardTitle>
            </CardHeader>
            <CardContent>
              {domainEntries.length === 0 ? (
                <p className="text-ink-disabled text-sm text-center py-6">{t('overview.no_data')}</p>
              ) : (
                <div className="space-y-4">
                  {domainEntries.map(([domain, count]) => {
                    const pct = Math.round((count / totalDomainCount) * 100)
                    return (
                      <div key={domain}>
                        <div className="flex items-baseline justify-between text-xs mb-1.5">
                          <span className="font-medium text-ink-primary">{domain}</span>
                          <span className="tabular-nums text-ink-secondary">
                            <strong className="text-ink-primary font-semibold">{count}</strong> · {pct}%
                          </span>
                        </div>
                        <div className="w-full bg-black/[0.05] h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${DOMAIN_COLORS[domain] ?? 'bg-brand-6'}`}
                            style={{ width: `${(count / maxDomainCount) * 100}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {totalOntologies > 0 && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>{t('overview.ont_status')}</CardTitle>
              </CardHeader>
              <div className="divide-y divide-black/[0.05]">
                {statusEntries.map(([status, count]) => (
                  <div key={status} className="px-5 py-3 flex items-center justify-between text-sm">
                    <StatusBadge status={status} />
                    <span className="tabular-nums font-semibold text-ink-primary">{count}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
