import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ontologyApi } from '@/api/ontologies'
import { apiClient } from '@/api/client'
import ConfirmDialog from '@/components/ConfirmDialog'
import TablePagination from '@/components/TablePagination'
import { Pencil, Trash2, Plus, Search, ToggleLeft, ToggleRight } from 'lucide-react'
import type { Action } from '@/types/ontology'

type ActionRow = Action

export default function ActionsTab({ ontologyId }: { ontologyId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [showCreate, setShowCreate] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Action | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const { register, handleSubmit, reset } = useForm<Partial<Action>>()

  const { data, isLoading } = useQuery({
    queryKey: ['actions', ontologyId, { page, pageSize, searchQ }],
    queryFn: () =>
      ontologyApi.listActionsPage(ontologyId, {
        page,
        page_size: pageSize,
        search: searchQ.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
  })

  const actions = (data?.items ?? []) as ActionRow[]
  const total = data?.total ?? 0

  const createMut = useMutation({
    mutationFn: (payload: Partial<Action>) => ontologyApi.createAction(ontologyId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['actions', ontologyId] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setShowCreate(false)
      reset()
    },
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => ontologyApi.deleteAction(ontologyId, id),
    onSuccess: () => {
      if (actions.length === 1 && page > 1) {
        setPage(p => Math.max(1, p - 1))
      }
      qc.invalidateQueries({ queryKey: ['actions', ontologyId] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
  })
  const toggleMut = useMutation({
    mutationFn: (id: string) => apiClient.post(`/ontologies/${ontologyId}/actions/${id}/toggle`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['actions', ontologyId] }),
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            value={searchQ}
            onChange={e => { setSearchQ(e.target.value); setPage(1) }}
            placeholder={t('actions.ph_search')}
            className="w-full border rounded-lg pl-8 pr-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={() => { setShowCreate(true); reset() }}
          className="flex items-center gap-2 px-3 py-2 bg-brand-6 text-white rounded-lg text-sm"
        >
          <Plus size={14} /> {t('actions.add')}
        </button>
      </div>
      <div className="bg-white border rounded-lg overflow-hidden">
        {isLoading ? (
          <p className="py-8 text-center text-gray-400">{t('common.loading')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-max">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-gray-500 text-xs font-medium">{t('actions.col_name')}</th>
                  <th className="px-4 py-3 text-left text-gray-500 text-xs font-medium">{t('actions.col_rule')}</th>
                  <th className="px-4 py-3 text-left text-gray-500 text-xs font-medium">{t('actions.col_desc')}</th>
                  <th className="px-4 py-3 text-left text-gray-500 text-xs font-medium">{t('actions.col_linked_entities')}</th>
                  <th className="px-4 py-3 text-left text-gray-500 text-xs font-medium">{t('actions.col_status')}</th>
                  <th className="px-4 py-3 text-center text-gray-500 text-xs font-medium">{t('actions.col_enabled')}</th>
                  <th className="px-4 py-3 text-right text-gray-500 text-xs font-medium sticky right-0 bg-gray-50 z-10 border-l border-gray-200">{t('actions.col_actions')}</th>
                </tr>
              </thead>
              <tbody>
                {actions.map(a => {
                  const le = (typeof a.linked_entities === 'string' ? JSON.parse(a.linked_entities || '[]') : a.linked_entities) || []
                  const rules = a.rules || []
                  const rulesSummary = rules.length ? `${rules[0].operation} ${rules[0].target}${rules.length > 1 ? ` +${rules.length - 1}` : ''}` : '—'
                  const status = a.status || 'draft'
                  const enabled = a.enabled !== false
                  const description = a.description || ''
                  return (
                    <tr key={a.id} className="group border-b hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{a.name_cn}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-1.5 py-0.5 rounded border bg-gray-50 text-gray-600 font-mono" title={rulesSummary}>{rulesSummary}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 max-w-xs truncate" title={description}>{description || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {le.map((e: string) => (
                            <span key={e} className="text-xs bg-brand-1 text-brand-7 px-1.5 py-0.5 rounded">{e}</span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${
                          status === 'published' ? 'bg-green-50 text-green-700 border-green-200' :
                          status === 'draft' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-gray-50 text-gray-600'
                        }`}>{status}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={() => toggleMut.mutate(a.id)} className="text-gray-500 hover:text-black">
                          {enabled ? <ToggleRight size={16} className="text-green-600" /> : <ToggleLeft size={16} className="text-gray-400" />}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right sticky right-0 bg-white group-hover:bg-gray-50 z-10 border-l border-gray-200" onClick={ev => ev.stopPropagation()}>
                        <div className="inline-flex items-center gap-3">
                          <button onClick={() => navigate(`/ontologies/${ontologyId}/actions/${a.id}`)} title={t('common.edit')} className="p-1.5 rounded text-brand-6 hover:bg-brand-1"><Pencil size={14} /></button>
                          <button onClick={() => setDeleteTarget(a)} title={t('common.delete')} className="p-1.5 rounded text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && actions.length === 0 && (
          <p className="text-center text-gray-400 py-8">{searchQ ? t('actions.no_match') : t('actions.empty')}</p>
        )}
        {!isLoading && total > 0 && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={size => { setPageSize(size); setPage(1) }}
          />
        )}
      </div>
      {showCreate && (
        <div className="fixed inset-0 bg-[#14141A]/45 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 w-96">
            <h3 className="font-semibold mb-4">{t('actions.add')}</h3>
            <form onSubmit={handleSubmit(payload => createMut.mutate(payload))} className="space-y-3">
              <input {...register('name_cn', { required: true })} placeholder={t('entities.ph_name_cn')} className="w-full border rounded-lg px-3 py-2 text-sm" />
              <input {...register('name_en')} placeholder={t('entities.ph_name_en')} className="w-full border rounded-lg px-3 py-2 text-sm" />
              <textarea {...register('description')} placeholder={t('entities.ph_desc')} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm resize-none" />
              <p className="text-xs text-gray-400">{t('actions.create_hint')}</p>
              <input {...register('confidence', { valueAsNumber: true })} type="number" step="0.01" min="0" max="1" placeholder={t('entities.ph_confidence')} className="w-full border rounded-lg px-3 py-2 text-sm" />
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => { setShowCreate(false); reset() }} className="px-4 py-2 border rounded-lg text-sm">{t('common.cancel')}</button>
                <button type="submit" className="px-4 py-2 bg-brand-6 text-white rounded-lg text-sm">{t('common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('actions.delete_title')}
        message={t('actions.delete_confirm', { name: deleteTarget?.name_cn ?? '' })}
        onConfirm={() => { if (deleteTarget) deleteMut.mutate(deleteTarget.id); setDeleteTarget(null) }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
