import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input } from '@/components/ui'

export interface AgentFilterValues {
  id: string
  name: string
  createdFrom: string
  createdTo: string
}

interface Props {
  values: AgentFilterValues
  onApply: (values: AgentFilterValues) => void
  onClear: () => void
}

export default function AgentFilters({ values, onApply, onClear }: Props) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(values)

  useEffect(() => {
    void Promise.resolve().then(() => setDraft(values))
  }, [values])

  const dirty = draft.id !== values.id || draft.name !== values.name
    || draft.createdFrom !== values.createdFrom || draft.createdTo !== values.createdTo

  return (
    <Card className="p-3.5 flex items-center gap-2.5 flex-wrap" data-testid="agent-filters">
      <Input
        value={draft.id}
        onChange={e => setDraft(d => ({ ...d, id: e.target.value }))}
        placeholder={t('agent.list.id_filter', 'ID')}
        aria-label={t('agent.list.id_filter', 'ID')}
        className="w-48 h-8 text-xs"
      />
      <Input
        value={draft.name}
        onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
        placeholder={t('agent.list.name_filter', 'Name')}
        aria-label={t('agent.list.name_filter', 'Name')}
        className="w-48 h-8 text-xs"
      />
      <Input
        value={draft.createdFrom}
        onChange={e => setDraft(d => ({ ...d, createdFrom: e.target.value }))}
        placeholder={t('agent.list.created_from_placeholder', '2026-08-01T00:00:00Z')}
        aria-label={t('agent.list.created_from', 'Created from')}
        className="w-52 h-8 text-xs font-mono"
      />
      <Input
        value={draft.createdTo}
        onChange={e => setDraft(d => ({ ...d, createdTo: e.target.value }))}
        placeholder={t('agent.list.created_to_placeholder', '2026-08-31T23:59:59Z')}
        aria-label={t('agent.list.created_to', 'Created to')}
        className="w-52 h-8 text-xs font-mono"
      />
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => dirty && onApply(draft)}
        disabled={!dirty}
      >
        {t('agent.list.filter', 'Filter')}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onClear}
      >
        {t('agent.list.clear_filters', 'Clear filters')}
      </Button>
    </Card>
  )
}
