import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClientV2 } from '@/api/client'
import { CheckCircle, Loader2, Plus, Play, Database, ChevronDown, ChevronRight, Sparkles, Search, X } from 'lucide-react'

interface Mapping {
  id: string
  curated_dataset_id: string | null
  dataset_name: string | null
  row_count: number | null
  entity_class: string
  field_mapping: Record<string, string>
  status: string
  confidence: number | null
  created_at: string | null
}

interface CuratedDataset {
  id: string
  name: string
  status: string
  row_count: number | null
  quality_score: number | null
}

interface ApplyResult {
  instances_written?: number
  v1_entities_written?: number
  nodes_created?: number
  total_rows?: number
}

interface BuildAllResult {
  total_instances?: number
  total_entities?: number
  total_relations?: number
  total_logic?: number
  total_actions?: number
  chroma_entities_written?: number
}

interface PreviewResponse {
  rows?: Record<string, unknown>[]
}

interface FieldMappingSuggestion {
  column_name: string
  property_name: string
  confidence?: number
}

interface MappingSuggestion {
  entity_class: string
  entity_class_cn?: string
  primary_key_column?: string
  field_mappings?: FieldMappingSuggestion[]
}

function StatusChip({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    applied: 'bg-green-50 border-green-200 text-green-700',
    draft: 'bg-gray-50 border-gray-200 text-gray-500',
    active: 'bg-brand-1 border-brand-6/25 text-brand-7',
  }
  return (
    <span className={`text-xs px-2 py-0.5 rounded border ${cfg[status] ?? cfg.draft}`}>
      {status}
    </span>
  )
}

function MappingRow({ mapping, ontologyId, onApplied }: { mapping: Mapping; ontologyId: string; onApplied: () => void }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const [applying, setApplying] = useState(false)
  const [applyResult, setApplyResult] = useState<ApplyResult | null>(null)
  const [applyError, setApplyError] = useState('')

  const handleApply = async () => {
    setApplying(true)
    setApplyError('')
    setApplyResult(null)
    try {
      const res = await apiClientV2.post<ApplyResult>(
        `/ontologies/${ontologyId}/mappings/${mapping.id}/apply-from-dataset`
      )
      setApplyResult(res)
      onApplied()
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string }
      setApplyError(err?.detail || err?.message || t('curatedMapping.apply_failed'))
    } finally {
      setApplying(false)
    }
  }

  const fieldEntries = Object.entries(mapping.field_mapping || {}).filter(
    ([k]) => !k.startsWith('__')
  )

  return (
    <div className="border rounded-xl bg-white overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          onClick={() => setExpanded(e => !e)}
          className="text-gray-400 hover:text-gray-700 flex-shrink-0"
        >
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        <Database size={15} className="text-brand-6 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{mapping.entity_class}</span>
            <StatusChip status={mapping.status} />
          </div>
          <p className="text-xs text-gray-400 truncate mt-0.5">
            {mapping.dataset_name ?? mapping.curated_dataset_id?.slice(0, 8)}
            {mapping.row_count != null && ` · ${t('curatedMapping.rows_suffix', { count: mapping.row_count })}`}
          </p>
        </div>
        <button
          onClick={handleApply}
          disabled={applying}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-6 text-white rounded-lg text-xs hover:bg-brand-5 disabled:opacity-50 flex-shrink-0"
        >
          {applying ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
          {applying ? t('curatedMapping.applying') : t('curatedMapping.apply_mapping')}
        </button>
      </div>

      {/* Apply result */}
      {applyResult && (
        <div className="mx-4 mb-3 flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
          <CheckCircle size={13} />
          {t('curatedMapping.write_done', { count: applyResult.instances_written ?? applyResult.v1_entities_written ?? applyResult.nodes_created ?? 0 })}
          {applyResult.total_rows != null && applyResult.total_rows > 0 && t('curatedMapping.write_done_total_rows', { count: applyResult.total_rows })}
        </div>
      )}
      {applyError && (
        <div className="mx-4 mb-3 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {applyError}
        </div>
      )}

      {/* Field mapping detail */}
      {expanded && fieldEntries.length > 0 && (
        <div className="border-t mx-4 mb-3 pt-3">
          <p className="text-xs font-medium text-gray-500 mb-2">{t('curatedMapping.field_mapping')}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {fieldEntries.map(([col, prop]) => (
              <div key={col} className="flex items-center gap-1.5 text-xs bg-gray-50 rounded px-2 py-1">
                <span className="font-mono text-gray-500">{col}</span>
                <span className="text-gray-300">→</span>
                <span className="font-mono text-brand-7">{prop}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface SuggestionItem {
  datasetId: string
  datasetName: string
  suggestion: MappingSuggestion
}

function LinkDatasetPanel({
  ontologyId,
  linkedDatasetIds,
  onDone,
  onPartialSaved,
}: {
  ontologyId: string
  linkedDatasetIds: Set<string>
  onDone: () => void
  onPartialSaved: () => void
}) {
  const { t } = useTranslation()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [searchQ, setSearchQ] = useState('')
  const [suggesting, setSuggesting] = useState(false)
  const [suggestProgress, setSuggestProgress] = useState<{ done: number; total: number } | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([])
  const [saving, setSaving] = useState(false)
  const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')

  const { data: datasets = [], isLoading } = useQuery<CuratedDataset[]>({
    queryKey: ['curated-all'],
    queryFn: () => apiClientV2.get<CuratedDataset[]>('/curated'),
  })

  const approvedDatasets = useMemo(
    () => (datasets as CuratedDataset[]).filter(d => d.status === 'approved'),
    [datasets]
  )

  const filteredDatasets = useMemo(() => {
    const q = searchQ.trim().toLowerCase()
    if (!q) return approvedDatasets
    return approvedDatasets.filter(d => d.name.toLowerCase().includes(q))
  }, [approvedDatasets, searchQ])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const toggleDataset = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
    setSuggestions([])
    setError('')
  }

  const selectAllUnlinked = () => {
    const unlinked = approvedDatasets.filter(d => !linkedDatasetIds.has(d.id)).map(d => d.id)
    setSelectedIds(unlinked)
    setSuggestions([])
    setError('')
  }

  const clearSelection = () => {
    setSelectedIds([])
    setSuggestions([])
    setError('')
  }

  const removeSuggestion = (datasetId: string) => {
    setSuggestions(prev => prev.filter(item => item.datasetId !== datasetId))
    setSelectedIds(prev => prev.filter(id => id !== datasetId))
  }

  const handleSuggest = async () => {
    if (selectedIds.length === 0) return
    setSuggesting(true)
    setError('')
    setSuggestions([])
    setSuggestProgress({ done: 0, total: selectedIds.length })

    const nextSuggestions: SuggestionItem[] = []
    const errors: string[] = []

    try {
      let done = 0
      for (const id of selectedIds) {
        const ds = approvedDatasets.find(d => d.id === id)
        const dsName = ds?.name ?? id.slice(0, 8)
        try {
          const preview = await apiClientV2.get<PreviewResponse>(`/curated/${id}/preview?limit=5`)
          const columns = preview.rows != null && preview.rows.length > 0 ? Object.keys(preview.rows[0]) : []
          const res = await apiClientV2.post<MappingSuggestion>(`/ontologies/${ontologyId}/mappings/suggest`, {
            dataset_name: ds?.name ?? '',
            columns,
            sample_rows: preview.rows?.slice(0, 3) ?? [],
            ontology_domain: '',
          })
          nextSuggestions.push({ datasetId: id, datasetName: dsName, suggestion: res })
        } catch (e: unknown) {
          const err = e as { detail?: string; message?: string }
          errors.push(`${dsName}: ${err?.detail || err?.message || t('curatedMapping.suggest_failed')}`)
        } finally {
          done += 1
          setSuggestProgress({ done, total: selectedIds.length })
        }
      }
      setSuggestions(nextSuggestions)
      if (errors.length > 0) {
        setError(errors.join('；'))
      }
    } finally {
      setSuggesting(false)
      setSuggestProgress(null)
    }
  }

  const handleSave = async () => {
    if (suggestions.length === 0) return
    setSaving(true)
    setError('')
    setSaveProgress({ done: 0, total: suggestions.length })

    const savedIds = new Set<string>()
    const errors: string[] = []

    try {
      let done = 0
      for (const item of suggestions) {
        try {
          const fieldMapping: Record<string, string> = {}
          for (const fm of item.suggestion.field_mappings ?? []) {
            fieldMapping[fm.column_name] = fm.property_name
          }
          if (item.suggestion.primary_key_column) {
            fieldMapping['__primary_key__'] = item.suggestion.primary_key_column
          }
          await apiClientV2.post(`/ontologies/${ontologyId}/mappings`, {
            curated_dataset_id: item.datasetId,
            entity_class: item.suggestion.entity_class,
            entity_class_cn: item.suggestion.entity_class_cn,
            field_mapping: fieldMapping,
            confidence: 0.9,
          })
          savedIds.add(item.datasetId)
        } catch (e: unknown) {
          const err = e as { detail?: string; message?: string }
          errors.push(`${item.datasetName}: ${err?.detail || err?.message || t('curatedMapping.save_failed')}`)
        } finally {
          done += 1
          setSaveProgress({ done, total: suggestions.length })
        }
      }

      if (errors.length === 0) {
        onDone()
      } else {
        if (savedIds.size > 0) {
          onPartialSaved()
          setSuggestions(prev => prev.filter(s => !savedIds.has(s.datasetId)))
          setSelectedIds(prev => prev.filter(id => !savedIds.has(id)))
        }
        setError(errors.join('；'))
      }
    } finally {
      setSaving(false)
      setSaveProgress(null)
    }
  }

  return (
    <div className="border rounded-xl bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{t('curatedMapping.link_dataset_title')}</p>
          <p className="text-xs text-gray-400 mt-0.5">{t('curatedMapping.select_multiple_hint')}</p>
        </div>
        {approvedDatasets.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            {selectedIds.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-brand-1 text-brand-7 font-medium">
                {t('curatedMapping.selected_count', { count: selectedIds.length })}
              </span>
            )}
            <button
              type="button"
              onClick={selectAllUnlinked}
              disabled={suggesting || saving}
              className="px-2 py-1 border rounded hover:bg-gray-50 disabled:opacity-50"
            >
              {t('curatedMapping.select_all_unlinked')}
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={clearSelection}
                disabled={suggesting || saving}
                className="px-2 py-1 border rounded text-gray-500 hover:bg-gray-50 disabled:opacity-50"
              >
                {t('curatedMapping.clear_selection')}
              </button>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-gray-400">{t('curatedMapping.loading')}</p>
      ) : approvedDatasets.length === 0 ? (
        <p className="text-xs text-gray-400">{t('curatedMapping.no_approved_datasets')}</p>
      ) : (
        <>
          {approvedDatasets.length > 5 && (
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                placeholder={t('curatedMapping.search_datasets')}
                className="w-full border rounded-lg pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-6/30 focus:border-brand-6"
              />
            </div>
          )}

          <div className="border rounded-lg divide-y max-h-56 overflow-y-auto">
            {filteredDatasets.map(d => {
              const checked = selectedSet.has(d.id)
              const alreadyLinked = linkedDatasetIds.has(d.id)
              return (
                <label
                  key={d.id}
                  className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer transition-colors ${
                    checked ? 'bg-brand-1/60' : 'hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={suggesting || saving}
                    onChange={() => toggleDataset(d.id)}
                    className="rounded border-gray-300 text-black focus:ring-brand-6/30 focus:border-brand-6"
                  />
                  <span className="flex-1 min-w-0 truncate font-medium text-gray-800">{d.name}</span>
                  {d.row_count != null && (
                    <span className="text-xs text-gray-400 flex-shrink-0">
                      {t('curatedMapping.rows_suffix', { count: d.row_count })}
                    </span>
                  )}
                  {alreadyLinked && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-green-50 text-green-700 border border-green-200 flex-shrink-0">
                      {t('curatedMapping.already_linked')}
                    </span>
                  )}
                </label>
              )
            })}
          </div>

          {selectedIds.length > 0 && suggestions.length === 0 && (
            <button
              type="button"
              onClick={handleSuggest}
              disabled={suggesting}
              className="flex items-center gap-1.5 px-4 py-2 border border-brand-6 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              {suggesting ? <Loader2 size={14} className="animate-spin" /> : null}
              {suggesting && suggestProgress
                ? t('curatedMapping.suggesting_progress', { done: suggestProgress.done, total: suggestProgress.total })
                : selectedIds.length > 1
                  ? t('curatedMapping.auto_generate_count', { count: selectedIds.length })
                  : t('curatedMapping.auto_generate')}
            </button>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}

          {suggestions.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {suggestions.map(({ datasetId, datasetName, suggestion }) => (
                  <div key={datasetId} className="border rounded-lg p-3 space-y-2 bg-gray-50/40">
                    <div className="flex items-start justify-between gap-2">
                      <div className="bg-brand-1 border border-brand-6/25 rounded-lg p-2.5 text-xs space-y-1 flex-1 min-w-0">
                        <p className="text-gray-500 truncate">{datasetName}</p>
                        <p className="font-medium text-brand-7">
                          {t('curatedMapping.entity_type_label', { name: suggestion.entity_class })}
                          {suggestion.entity_class_cn && (
                            <span className="ml-1 text-brand-6">({suggestion.entity_class_cn})</span>
                          )}
                        </p>
                        {suggestion.primary_key_column && (
                          <p className="text-brand-7">
                            {t('curatedMapping.primary_key_label')}
                            <span className="font-mono">{suggestion.primary_key_column}</span>
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSuggestion(datasetId)}
                        disabled={saving}
                        title={t('curatedMapping.remove_item')}
                        className="p-1 text-gray-400 hover:text-red-500 rounded"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-gray-500">{t('curatedMapping.field_mapping_suggestion')}</p>
                      {(suggestion.field_mappings ?? []).map(fm => (
                        <div key={fm.column_name} className="flex items-center gap-2 text-xs bg-white border rounded px-2 py-1">
                          <span className="font-mono text-gray-600 w-32 truncate">{fm.column_name}</span>
                          <span className="text-gray-300">→</span>
                          <span className="font-mono text-brand-7">{fm.property_name}</span>
                          {fm.confidence != null && (
                            <span className="ml-auto text-gray-300">{Math.round(fm.confidence * 100)}%</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 bg-brand-6 text-white rounded-lg text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
                  {saving && saveProgress
                    ? t('curatedMapping.saving_progress', { done: saveProgress.done, total: saveProgress.total })
                    : suggestions.length > 1
                      ? t('curatedMapping.confirm_save_count', { count: suggestions.length })
                      : t('curatedMapping.confirm_save')}
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestions([])}
                  disabled={saving}
                  className="px-3 py-2 text-sm border rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  {t('curatedMapping.regenerate')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function CuratedDatasetsTab({ ontologyId }: { ontologyId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [showLink, setShowLink] = useState(false)
  const [buildingAll, setBuildingAll] = useState(false)
  const [buildAllResult, setBuildAllResult] = useState<BuildAllResult | null>(null)
  const [buildAllError, setBuildAllError] = useState('')

  const { data: mappings = [], isLoading } = useQuery<Mapping[]>({
    queryKey: ['mappings', ontologyId],
    queryFn: () => apiClientV2.get<Mapping[]>(`/ontologies/${ontologyId}/mappings`),
  })

  const invalidateOntologyQueries = () => {
    qc.invalidateQueries({ queryKey: ['mappings', ontologyId] })
    qc.invalidateQueries({ queryKey: ['ontology', ontologyId] })
    qc.invalidateQueries({ queryKey: ['entities', ontologyId] })
    qc.invalidateQueries({ queryKey: ['logic', ontologyId] })
    qc.invalidateQueries({ queryKey: ['actions', ontologyId] })
    qc.invalidateQueries({ queryKey: ['graph', ontologyId] })
    qc.invalidateQueries({ queryKey: ['stats'] })
  }

  const handleApplied = () => {
    invalidateOntologyQueries()
  }

  const handleBuildAll = async () => {
    setBuildingAll(true)
    setBuildAllError('')
    setBuildAllResult(null)
    try {
      const res = await apiClientV2.post<BuildAllResult>(
        `/ontologies/${ontologyId}/mappings/build-all`
      )
      setBuildAllResult(res)
      invalidateOntologyQueries()
    } catch (e: unknown) {
      const err = e as { detail?: string; message?: string }
      setBuildAllError(err?.detail || err?.message || t('curatedMapping.build_all_failed'))
    } finally {
      setBuildingAll(false)
    }
  }

  const handleLinkDone = () => {
    setShowLink(false)
    qc.invalidateQueries({ queryKey: ['mappings', ontologyId] })
  }

  if (isLoading) return <div className="text-gray-400 text-sm py-8 text-center">{t('curatedMapping.loading')}</div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          {t('curatedMapping.link_desc')}
        </p>
        <div className="flex items-center gap-2 flex-shrink-0">
          {(mappings as Mapping[]).length > 0 && (
            <button
              onClick={handleBuildAll}
              disabled={buildingAll}
              title={t('curatedMapping.build_all_hint')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-6 text-white rounded-lg text-sm hover:bg-brand-5 disabled:opacity-50"
            >
              {buildingAll ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {buildingAll ? t('curatedMapping.building_all') : t('curatedMapping.build_all')}
            </button>
          )}
          <button
            onClick={() => setShowLink(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50"
          >
            <Plus size={14} />
            {t('curatedMapping.link_dataset_button')}
          </button>
        </div>
      </div>

      {buildAllResult && (
        <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
          <CheckCircle size={14} className="flex-shrink-0" />
          <span>
            {t('curatedMapping.build_all_done', {
              instances: buildAllResult.total_instances ?? buildAllResult.total_entities ?? 0,
              relations: buildAllResult.total_relations ?? 0,
              logic: buildAllResult.total_logic ?? 0,
              actions: buildAllResult.total_actions ?? 0,
            })}
          </span>
        </div>
      )}
      {buildAllError && (
        <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {buildAllError}
        </div>
      )}

      {showLink && (
        <LinkDatasetPanel
          ontologyId={ontologyId}
          linkedDatasetIds={new Set((mappings as Mapping[]).map(m => m.curated_dataset_id).filter(Boolean) as string[])}
          onDone={handleLinkDone}
          onPartialSaved={() => qc.invalidateQueries({ queryKey: ['mappings', ontologyId] })}
        />
      )}

      {(mappings as Mapping[]).length === 0 && !showLink ? (
        <div className="border-2 border-dashed rounded-xl py-16 text-center text-gray-400">
          <Database size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{t('curatedMapping.empty_title')}</p>
          <p className="text-xs mt-1">{t('curatedMapping.empty_hint')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {(mappings as Mapping[]).map(m => (
            <MappingRow key={m.id} mapping={m} ontologyId={ontologyId} onApplied={handleApplied} />
          ))}
        </div>
      )}
    </div>
  )
}
