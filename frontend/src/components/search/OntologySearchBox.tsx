import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { apiClientV2 } from '@/api/client'

type SearchMode = 'keyword' | 'semantic'

interface SearchResult {
  id: string
  document: string
  metadata: Record<string, unknown>
  score?: number
}

export default function OntologySearchBox({ ontologyId }: { ontologyId: string }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<SearchMode>('keyword')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) return
    setLoading(true)
    try {
      const endpoint = mode === 'semantic'
        ? `/ontologies/${ontologyId}/search/semantic?q=${encodeURIComponent(query)}`
        : `/ontologies/${ontologyId}/search/keyword?q=${encodeURIComponent(query)}`
      const res = await apiClientV2.get<{ results?: SearchResult[] }>(endpoint)
      setResults(res.results || [])
      setSearched(true)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center">
        <div className="flex border border-surface-border rounded overflow-hidden shrink-0">
          {(['keyword', 'semantic'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === m ? 'bg-brand-6 text-white' : 'bg-white text-ink-secondary hover:bg-brand-1 hover:text-brand-7'
              }`}
            >
              {m === 'keyword' ? t('search.mode_keyword') : t('search.mode_semantic')}
            </button>
          ))}
        </div>
        <div className="flex-1 flex items-center bg-white border-2 border-brand-6 rounded-full pl-4 pr-1.5 py-1">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            placeholder={mode === 'semantic' ? t('search.ph_semantic') : t('search.ph_keyword')}
            className="flex-1 bg-transparent border-0 text-sm text-ink-primary placeholder:text-ink-disabled focus:outline-none focus:ring-0 focus:shadow-none"
          />
          <button
            onClick={handleSearch}
            disabled={loading}
            className="p-1.5 bg-brand-6 text-white rounded-full hover:bg-brand-5 active:bg-brand-7 transition-colors disabled:opacity-45"
          >
            <Search size={14} />
          </button>
        </div>
      </div>

      {searched && results.length === 0 && (
        <p className="text-sm text-ink-disabled">{t('search.no_results')}</p>
      )}

      {results.length > 0 && (
        <div className="border border-surface-border rounded-lg bg-white divide-y divide-surface-divider max-h-48 overflow-auto">
          {results.map(r => {
            const name = String(r.metadata?.name_cn || r.id)
            const entityType = r.metadata?.entity_type ? String(r.metadata.entity_type) : ''
            const score = r.score !== undefined ? (r.score * 100).toFixed(0) : null
            return (
              <div key={r.id} className="p-2.5 hover:bg-brand-1/60 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink-primary">{name}</span>
                  {score !== null && <span className="text-xs font-mono tabular-nums text-ink-secondary">{score}%</span>}
                </div>
                {entityType && <span className="text-xs text-brand-7">{entityType}</span>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
