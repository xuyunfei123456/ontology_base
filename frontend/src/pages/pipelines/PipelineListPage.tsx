import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Search, Play, Trash2,
  ExternalLink, X, Loader2, Workflow,
} from 'lucide-react'
import pipelinesApi from '@/api/v2/pipelines'
import type { Pipeline } from '@/api/v2/pipelines'
import { DOMAINS } from '@/types/ontology'
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  TableContainer,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui'

const STATUS_STYLE: Record<string, string> = {
  draft:     'bg-black/[0.04] text-ink-secondary',
  editing:   'bg-brand-6/[0.1] text-brand-7',
  running:   'bg-[#FF9500]/[0.12] text-[#B25000]',
  failed:    'bg-[#FF3B30]/[0.1] text-[#D70015]',
  published: 'bg-[#34C759]/[0.12] text-[#1A7F37]',
}

export default function PipelineListPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterDomain, setFilterDomain] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const [showCreate, setShowCreate] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    pipelinesApi.list({ search, domain: filterDomain, status: filterStatus })
      .then(res => setPipelines(Array.isArray(res) ? res : []))
      .catch(() => setPipelines([]))
      .finally(() => setLoading(false))
  }, [search, filterDomain, filterStatus])

  useEffect(() => {
    const timer = setTimeout(load, 0)
    return () => clearTimeout(timer)
  }, [search, filterDomain, filterStatus, load])

  const handleDelete = async (pl: Pipeline) => {
    if (!window.confirm(t('pipelines.confirm_delete', { name: pl.name }))) return
    await pipelinesApi.delete(pl.id)
    load()
  }

  const domains = [...new Set(pipelines.map(p => p.domain || t('data.domain_general')).filter(Boolean))]

  const filtered = pipelines.filter(p => {
    if (filterDomain && p.domain !== filterDomain) return false
    if (filterStatus && p.status !== filterStatus) return false
    if (search) {
      const q = search.toLowerCase()
      return p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
    }
    return true
  })

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ink-primary">{t('pipelines.list_title')}</h2>
          <p className="text-xs text-ink-secondary mt-0.5">{t('pipelines.list_subtitle')}</p>
        </div>
        <Button variant="primary" size="md" onClick={() => setShowCreate(true)}>
          <Plus size={15} strokeWidth={2} />
          <span>{t('pipelines.new_pipeline')}</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="p-3.5 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={14} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-disabled pointer-events-none" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('pipelines.ph_search')}
            className="h-8 pl-8 pr-7 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-disabled hover:text-ink-primary"
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          )}
        </div>
        <Select
          value={filterDomain}
          onChange={e => setFilterDomain(e.target.value)}
          className="h-8 w-auto min-w-[130px] text-xs"
        >
          <option value="">{t('pipelines.all_domains')}</option>
          {domains.map(d => <option key={d} value={d}>{d}</option>)}
        </Select>
        <Select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="h-8 w-auto min-w-[130px] text-xs"
        >
          <option value="">{t('pipelines.all_status')}</option>
          {Object.entries(STATUS_STYLE).map(([k]) => (
            <option key={k} value={k}>{t(`pipelines.status_${k}`)}</option>
          ))}
        </Select>
        <Button variant="ghost" size="sm" onClick={load}>
          {t('pipelines.reset')}
        </Button>
      </Card>

      {/* List */}
      {loading ? (
        <div className="text-ink-disabled text-sm p-8 text-center">{t('common.loading')}</div>
      ) : filtered.length === 0 ? (
        <Card className="p-14 text-center text-ink-disabled space-y-2.5">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.04] text-ink-disabled mx-auto">
            <Workflow size={22} strokeWidth={1.75} />
          </span>
          <p className="text-sm font-medium text-ink-secondary">{search || filterDomain ? t('pipelines.no_match') : t('pipelines.empty')}</p>
          <p className="text-xs">{t('pipelines.empty_hint')}</p>
        </Card>
      ) : (
        <TableContainer>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t('pipelines.col_id')}</TableHead>
                <TableHead>{t('pipelines.col_name')}</TableHead>
                <TableHead>{t('pipelines.col_domain')}</TableHead>
                <TableHead>{t('pipelines.col_status')}</TableHead>
                <TableHead>{t('pipelines.col_version')}</TableHead>
                <TableHead>{t('pipelines.col_branch')}</TableHead>
                <TableHead className="text-right">{t('pipelines.col_actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(pl => (
                <TableRow key={pl.id}>
                  <TableCell className="font-mono text-xs text-ink-disabled" title={pl.id}>
                    {pl.id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-medium text-ink-primary">{pl.name}</TableCell>
                  <TableCell className="text-xs text-ink-secondary">{pl.domain || t('data.domain_general')}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center text-[11px] px-2.5 py-0.5 rounded-full font-medium ${STATUS_STYLE[pl.status] || STATUS_STYLE.draft}`}>
                      {t(`pipelines.status_${pl.status}`, pl.status)}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-ink-secondary">v{pl.version || 1}</TableCell>
                  <TableCell className="text-xs text-ink-secondary font-mono">{pl.branch || 'main'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      <button
                        type="button"
                        onClick={() => navigate(`/data/pipelines/${pl.id}`)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-brand-6/[0.08] text-ink-secondary hover:text-brand-7 transition-colors"
                        title={t('common.edit')}
                      >
                        <ExternalLink size={14} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => pipelinesApi.runSync(pl.id).then(load)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-brand-6/[0.08] text-ink-secondary hover:text-brand-7 transition-colors"
                        title={t('pipelines.run_title')}
                      >
                        <Play size={14} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pl)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FF3B30]/[0.08] text-ink-disabled hover:text-[#D70015] transition-colors"
                        title={t('common.delete')}
                      >
                        <Trash2 size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Create Modal (Radix UI Dialog) */}
      <PipelineCreateModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(pl) => {
          setShowCreate(false)
          navigate(`/data/pipelines/${pl.id}`)
        }}
      />
    </div>
  )
}

function PipelineCreateModal({
  open, onClose, onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (pl: Pipeline) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [domain, setDomain] = useState(DOMAINS[0])
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async () => {
    if (!name.trim()) { setError(t('pipelines.name_required_error')); return }
    setSaving(true)
    setError('')
    try {
      const pl = await pipelinesApi.create({
        name: name.trim(),
        domain,
        description,
        definition: { nodes: [], edges: [] },
      })
      onCreated(pl)
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string }
      setError(err?.detail || err?.message || t('pipelines.create_failed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('pipelines.create_title')}</DialogTitle>
        </DialogHeader>
        <div className="px-6 py-4 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">{t('pipelines.name_label')} *</label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t('pipelines.name_ph')}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">{t('pipelines.domain_label')}</label>
            <Select value={domain} onChange={e => setDomain(e.target.value)}>
              {DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">{t('pipelines.desc_label')}</label>
            <Textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              placeholder={t('pipelines.desc_ph')}
            />
          </div>
          {error && (
            <p className="text-[#D70015] text-xs bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={handleCreate} disabled={saving}>
            {saving && <Loader2 size={13} className="animate-spin" />}
            <span>{saving ? t('pipelines.creating') : t('pipelines.create')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
