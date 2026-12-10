import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ontologyLifecycleApi,
  displayStatus,
  type OntologyReleaseSummary,
  type PublishReceipt,
} from '@/api/ontologyLifecycle'
import type { OntologyStatus } from '@/types/ontology'
import {
  Button,
  Card,
  Textarea,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui'

interface Props {
  ontologyId: string
  status?: OntologyStatus | string
  isDirty?: boolean
  onStatusChange?: (status: string) => void
  onMutated?: () => void
}

interface PublishErrorFinding {
  code?: string
  path?: string
  message?: string
}

function errorFindings(err: unknown): PublishErrorFinding[] {
  const rec = err as { detail?: unknown; message?: unknown }
  if (Array.isArray(rec.detail)) return rec.detail as PublishErrorFinding[]
  if (rec?.detail && typeof rec.detail === 'object') {
    const detail = rec.detail as { code?: string; message?: string }
    if (detail.code || detail.message) return [detail]
  }
  return []
}

function errorMessage(err: unknown): string {
  const rec = err as { detail?: unknown; message?: unknown }
  if (typeof rec?.detail === 'string') return rec.detail
  if (typeof rec?.message === 'string') return rec.message
  return ''
}

export default function OntologyPublicationPanel({ ontologyId, status, isDirty = false, onStatusChange, onMutated }: Props) {
  const { t } = useTranslation()
  const [releases, setReleases] = useState<OntologyReleaseSummary[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [changelog, setChangelog] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [findings, setFindings] = useState<PublishErrorFinding[]>([])
  const [receipt, setReceipt] = useState<PublishReceipt | null>(null)
  const [runtimeDisabled, setRuntimeDisabled] = useState(false)

  const published = releases !== null && releases.length > 0
  const entityCount = receipt ? (Array.isArray(receipt.entities) ? receipt.entities.length : 0) : 0
  const relationCount = receipt ? (Array.isArray(receipt.relations) ? receipt.relations.length : 0) : 0

  useEffect(() => {
    let cancelled = false
    ontologyLifecycleApi.listReleases(ontologyId)
      .then(res => { if (!cancelled) { setReleases(Array.isArray(res.items) ? res.items : []); setLoadError('') } })
      .catch(() => { if (!cancelled) setLoadError('RELEASES_LOAD_FAILED') })
    return () => { cancelled = true }
  }, [ontologyId, retryTick])

  const runAction = async (action: () => Promise<unknown>, okMessage: string) => {
    setBusy(true)
    setActionError('')
    setFindings([])
    try {
      const result = (await action()) as { status?: unknown; runtime_disabled?: unknown }
      if (typeof result.status === 'string') onStatusChange?.(result.status)
      if (typeof result.runtime_disabled === 'boolean') setRuntimeDisabled(result.runtime_disabled)
      setActionError(okMessage)
      setDialogOpen(false)
      onMutated?.()
    } catch (err) {
      const fs = errorFindings(err)
      setFindings(fs)
      setActionError(errorMessage(err) || t('lifecycle.action_failed', '操作失败'))
    } finally {
      setBusy(false)
    }
  }

  const markCreated = () => runAction(
    () => ontologyLifecycleApi.markCreated(ontologyId),
    t('lifecycle.marked_created', '已创建'),
  )
  const archive = () => runAction(
    () => ontologyLifecycleApi.archive(ontologyId),
    t('lifecycle.archived', '已归档'),
  )
  const toggleRuntime = () => runAction(
    () => runtimeDisabled
      ? ontologyLifecycleApi.runtimeEnable(ontologyId)
      : ontologyLifecycleApi.runtimeDisable(ontologyId),
    runtimeDisabled ? t('lifecycle.runtime_enabled', '已启用') : t('lifecycle.runtime_disabled', '已停用'),
  )

  const publish = () => runAction(async () => {
    const result = await ontologyLifecycleApi.publish(ontologyId, { changelog: changelog || undefined })
    setReceipt(result)
    onStatusChange?.('published')
    try {
      const res = await ontologyLifecycleApi.listReleases(ontologyId)
      setReleases(Array.isArray(res.items) ? res.items : [])
    } catch { /* list refresh failure is non-fatal */ }
    return result
  }, t('lifecycle.published', '发布成功'))

  if (releases === null) {
    if (loadError === 'RELEASES_LOAD_FAILED') {
      return (
        <div
          className="rounded-2xl bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 p-4 space-y-2"
          data-testid="ontology-publication-panel"
          role="alert"
        >
          <p className="text-xs text-[#D70015]">{t('lifecycle.releases_load_failed', '发布记录加载失败')}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRetryTick(n => n + 1)}>
            {t('common.retry', '重试')}
          </Button>
        </div>
      )
    }
    return (
      <Card className="p-4 text-xs text-ink-disabled">{t('common.loading', '加载中…')}</Card>
    )
  }

  return (
    <Card
      className={`p-4 space-y-3 transition-colors ${
        published && isDirty
          ? 'border-brand-6/30 bg-brand-1/35'
          : ''
      }`}
      data-testid="ontology-publication-panel"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-ink-primary">
            {t('lifecycle.title', '发布生命周期')}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-black/[0.045] text-ink-secondary font-medium">
            {displayStatus(status, t)}
          </span>
          {published && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#34C759]/[0.12] text-[#1A7F37] font-medium tabular-nums">
              {t('lifecycle.published_badge', '已发布')} ({releases.length})
            </span>
          )}
          {published && isDirty && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#FF9500]/[0.12] text-[#B25000] font-medium">
              {t('lifecycle.dirty_badge', '有未发布修改')}
            </span>
          )}
          {runtimeDisabled && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-[#FF3B30]/[0.1] text-[#D70015] font-medium">
              {t('lifecycle.runtime_disabled_badge', '运行时已停用')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {status === 'draft' && (
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={markCreated}>
              {t('lifecycle.mark_created', '标记为已创建')}
            </Button>
          )}
          {(status === 'draft' || status === 'created' || (status === 'published' && isDirty)) && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => { setActionError(''); setFindings([]); setDialogOpen(true) }}
            >
              {status === 'published' ? t('lifecycle.publish_new_version', '发布新版本') : t('lifecycle.publish', '发布')}
            </Button>
          )}
          {status === 'created' && (
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={archive}>
              {t('lifecycle.archive', '归档')}
            </Button>
          )}
          {(status === 'draft' || status === 'created') && (
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={toggleRuntime}>
              {runtimeDisabled ? t('lifecycle.runtime_enable', '启用运行时') : t('lifecycle.runtime_disable', '停用运行时')}
            </Button>
          )}
        </div>
      </div>

      {loadError === 'RELEASES_LOAD_FAILED' && (
        <p className="text-xs text-[#D70015]">{t('lifecycle.releases_load_failed', '发布记录加载失败')}</p>
      )}

      {releases.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-black/[0.06]">
          {releases.slice(0, 5).map(r => (
            <span
              key={r.id}
              title={r.created_at ?? ''}
              className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-black/[0.04] text-ink-secondary"
            >
              {r.version}
            </span>
          ))}
        </div>
      )}

      {findings.length > 0 && (
        <div className="rounded-xl bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 p-3 space-y-1">
          <p className="text-xs font-semibold text-[#D70015]">{t('lifecycle.publish_blocked', '发布被阻止')}</p>
          {findings.map((f, i) => (
            <p key={i} className="text-xs text-[#D70015]/90 font-mono">
              {f.code ? `${f.code}${f.path ? ` @${f.path}` : ''}: ` : ''}{f.message ?? ''}
            </p>
          ))}
        </div>
      )}

      {actionError && !findings.length && <p className="text-xs text-ink-secondary">{actionError}</p>}

      {receipt && (
        <div className="rounded-xl bg-[#34C759]/[0.1] border border-[#34C759]/25 p-3 text-xs text-[#1A7F37] space-y-0.5">
          <p className="font-semibold">{t('lifecycle.publish_receipt', '发布回执')}</p>
          <p>
            {t('lifecycle.release_version', '版本')}: <span data-testid="receipt-version" className="font-mono">{receipt.release?.version ?? ''}</span>
          </p>
          {(entityCount > 0 || relationCount > 0) && (
            <p>
              {t('lifecycle.impact', '影响')}:{' '}
              <span data-testid="receipt-impact" className="font-mono">
                {t('lifecycle.impact_summary', '实体 {{e}} · 关系 {{r}}', { e: entityCount, r: relationCount })}
              </span>
            </p>
          )}
          {receipt.schema_hash && <p className="font-mono break-all opacity-80">{receipt.schema_hash.slice(0, 32)}…</p>}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(nextOpen) => { if (!nextOpen && !busy) setDialogOpen(false) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('lifecycle.publish_title', '发布本体')}</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-4">
            <Textarea
              value={changelog}
              onChange={e => setChangelog(e.target.value)}
              placeholder={t('lifecycle.changelog_placeholder', '变更说明（可选）')}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => setDialogOpen(false)}>
              {t('common.cancel', '取消')}
            </Button>
            <Button type="button" variant="primary" size="sm" disabled={busy} onClick={publish}>
              {t('lifecycle.confirm_publish', '确认发布')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
