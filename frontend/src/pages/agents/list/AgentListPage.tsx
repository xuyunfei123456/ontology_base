import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { agentsListApi, type AgentListItem } from '@/api/agentsList'
import ConfirmDialog from '@/components/ConfirmDialog'
import AgentFilters, { type AgentFilterValues } from './AgentFilters'
import {
  Button,
  Card,
  TableContainer,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui'

const PAGE_SIZE = 50

export default function AgentListPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const role = useAuthStore(s => s.user?.role)
  const canCreate = role === 'editor' || role === 'admin'

  const filters: AgentFilterValues = useMemo(() => ({
    id: searchParams.get('id') ?? '',
    name: searchParams.get('name') ?? '',
    createdFrom: searchParams.get('created_from') ?? '',
    createdTo: searchParams.get('created_before') ?? '',
  }), [searchParams])
  const cursor = searchParams.get('cursor') ?? ''

  const [items, setItems] = useState<AgentListItem[] | null>(null)
  const [loadError, setLoadError] = useState<{ message: string; correlation?: string } | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const [retryCount, setRetryCount] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<AgentListItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const applyFilters = useCallback((values: AgentFilterValues) => {
    const next = new URLSearchParams(searchParams)
    next.delete('cursor')
    const entries: [string, string][] = [
      ['id', values.id],
      ['name', values.name],
      ['created_from', values.createdFrom],
      ['created_before', values.createdTo],
    ]
    for (const [key, value] of entries) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setCursorStack([])
    setSearchParams(next)
  }, [searchParams, setSearchParams])

  const clearFilters = useCallback(() => {
    setCursorStack([])
    setSearchParams(new URLSearchParams())
  }, [setSearchParams])

  const nextPage = useCallback(() => {
    if (!nextCursor) return
    setCursorStack(s => [...s, cursor])
    const next = new URLSearchParams(searchParams)
    next.set('cursor', nextCursor)
    setSearchParams(next)
  }, [nextCursor, cursor, searchParams, setSearchParams])

  const prevPage = useCallback(() => {
    if (cursorStack.length === 0) return
    const prev = cursorStack[cursorStack.length - 1]
    setCursorStack(s => s.slice(0, -1))
    const next = new URLSearchParams(searchParams)
    if (prev) next.set('cursor', prev)
    else next.delete('cursor')
    setSearchParams(next)
  }, [cursorStack, searchParams, setSearchParams])

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => { if (!cancelled) { setItems(null); setLoadError(null) } })
    agentsListApi.list({
      id: filters.id || undefined,
      name: filters.name || undefined,
      created_from: filters.createdFrom || undefined,
      created_before: filters.createdTo || undefined,
      cursor: cursor || undefined,
      limit: PAGE_SIZE,
    })
      .then(res => {
        if (cancelled) return
        setItems(Array.isArray(res.items) ? res.items : [])
        setNextCursor(res.next_cursor)
        setHasMore(!!res.has_more)
      })
      .catch(err => {
        if (cancelled) return
        setLoadError({
          message: 'AGENTS_LOAD_FAILED',
          correlation: err?.correlation_id ?? err?.error?.correlation_id ?? '',
        })
      })
    return () => { cancelled = true }
  }, [filters.id, filters.name, filters.createdFrom, filters.createdTo, cursor, retryCount])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    try {
      await agentsListApi.delete(deleteTarget.agent_id)
      setItems(prev => (prev ?? []).filter(a => a.agent_id !== deleteTarget.agent_id))
      setDeleteTarget(null)
    } catch {
      setDeleteError(t('agent.list.delete_failed', '删除失败'))
    } finally {
      setDeleting(false)
    }
  }

  if (items === null && !loadError) {
    return (
      <Card className="p-6" data-testid="agent-list-loading">
        <div className="flex items-center justify-between mb-4">
          <div className="h-6 w-32 rounded-lg bg-black/[0.06] animate-pulse" />
          <div className="h-9 w-28 rounded-xl bg-black/[0.06] animate-pulse" />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} className="h-12 rounded-xl bg-black/[0.04] animate-pulse mb-2" />
        ))}
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
          {t('agent.list.title', 'Agents')}
        </h2>
        {canCreate && (
          <Button type="button" variant="primary" size="md" onClick={() => navigate('/agents/new')}>
            <Plus size={15} strokeWidth={2} />
            <span>{t('agent.list.create', '新建 Agent')}</span>
          </Button>
        )}
      </div>

      <AgentFilters values={filters} onApply={applyFilters} onClear={clearFilters} />

      {loadError && (
        <div className="rounded-2xl bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 p-4 text-xs text-[#D70015]" role="alert">
          <p className="font-medium">{t('agent.list.load_failed', '加载失败')}</p>
          {loadError.correlation && (
            <p className="font-mono text-[#D70015]/80 mt-1">
              {t('agent.list.correlation', 'correlation')}: {loadError.correlation}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setRetryCount(c => c + 1)}
            className="mt-2.5"
          >
            {t('agent.list.retry', 'Retry')}
          </Button>
        </div>
      )}

      {items !== null && items.length === 0 ? (
        <Card className="p-14 text-center text-ink-disabled text-sm" data-testid="agent-list-empty">
          <p>{t('agent.list.empty_filtered', 'No Agents match these filters')}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2.5 text-brand-7 hover:text-brand-6 hover:underline text-xs font-medium"
          >
            {t('agent.list.clear_filters', 'Clear filters')}
          </button>
        </Card>
      ) : items !== null ? (
        <TableContainer data-testid="agent-list">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t('agent.list.id', 'ID')}</TableHead>
                <TableHead>{t('agent.list.name', '名称')}</TableHead>
                <TableHead>{t('agent.list.version', '版本')}</TableHead>
                <TableHead>{t('agent.list.status', '状态')}</TableHead>
                <TableHead className="text-right">{t('agent.list.actions', '操作')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(a => (
                <TableRow key={a.agent_id}>
                  <TableCell className="font-mono text-xs text-ink-disabled" title={a.agent_id}>
                    {a.agent_id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-medium text-ink-primary">
                    {a.name ?? a.agent_id.slice(0, 8)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-ink-secondary">
                    v{a.version_no ?? '—'}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        a.status === 'archived'
                          ? 'bg-black/[0.05] text-ink-secondary'
                          : 'bg-[#34C759]/[0.12] text-[#1A7F37]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${a.status === 'archived' ? 'bg-ink-disabled' : 'bg-[#34C759]'}`} />
                      {a.status === 'archived' ? t('agent.list.status_archived', '已归档') : t('agent.list.status_active', '活跃')}
                    </span>
                  </TableCell>
                  <TableCell className="text-right space-x-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/agents/${a.agent_id}`)}
                      className="text-xs font-medium text-brand-7 hover:text-brand-6 hover:underline"
                    >
                      {t('agent.list.view', '查看')}
                    </button>
                    {a.can_edit && (
                      <button
                        type="button"
                        onClick={() => { setDeleteError(''); setDeleteTarget(a) }}
                        className="text-xs text-[#D70015] hover:underline disabled:opacity-50"
                      >
                        {t('agent.list.delete', '删除')}
                      </button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}

      {(hasMore || cursorStack.length > 0) && (
        <div className="flex justify-center gap-2.5 mt-4">
          {cursorStack.length > 0 && (
            <Button type="button" variant="secondary" size="sm" onClick={prevPage}>
              {t('agent.list.previous', '上一页')}
            </Button>
          )}
          {hasMore && (
            <Button type="button" variant="secondary" size="sm" onClick={nextPage}>
              {t('agent.list.next', '下一页')}
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('agent.list.confirm_delete', '确认删除')}
        message={t('agent.list.confirm_delete_msg', '确定要删除智能体「{{name}}」吗？此操作不可撤销，将同时删除其所有会话记录。', { name: deleteTarget?.name ?? deleteTarget?.agent_id })}
        error={deleteError}
        confirmLabel={deleting ? t('agent.list.deleting', '删除中…') : t('agent.list.confirm_delete_action', '确认删除')}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteTarget(null); setDeleteError('') }}
      />
    </div>
  )
}
