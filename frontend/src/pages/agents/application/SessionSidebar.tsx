import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import type { AgentSession } from '@/api/agentSessions'

interface Props {
  sessions: AgentSession[]
  activeSessionId: string | null
  onSelect: (sessionId: string) => void
  onNew: () => void
  onDelete?: (sessionId: string) => void
}

export default function SessionSidebar({ sessions, activeSessionId, onSelect, onNew, onDelete }: Props) {
  const { t } = useTranslation()

  return (
    <div className="border-r w-56 shrink-0 flex flex-col" data-testid="session-sidebar">
      <div className="p-3 border-b">
        <button type="button" data-testid="session-new" onClick={onNew}
          className="w-full bg-brand-6 text-white rounded-lg px-3 py-1.5 text-sm hover:bg-brand-5">
          {t('agent.app.new_session', '+ New')}
        </button>
      </div>
      <div className="flex-1 overflow-auto p-2 space-y-1">
        {sessions.map(s => {
          const isActive = activeSessionId === s.id
          return (
            <div key={s.id}
              className={`group flex items-center rounded-lg ${isActive ? 'bg-brand-6 text-white' : 'hover:bg-gray-100'}`}>
              <button type="button"
                onClick={() => onSelect(s.id)}
                title={s.title || undefined}
                className="flex-1 min-w-0 text-left px-3 py-2 text-sm truncate">
                {s.title || t('agent.app.new_chat', '新对话')}
                {s.status === 'closed' && <span className="ml-2 text-xs opacity-60">closed</span>}
              </button>
              {onDelete && (
                <button type="button"
                  data-testid={`session-delete-${s.id}`}
                  aria-label={t('agent.app.delete_session', '删除会话')}
                  title={t('agent.app.delete_session', '删除会话')}
                  onClick={e => { e.stopPropagation(); onDelete(s.id) }}
                  className={`p-1.5 mr-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity ${
                    isActive ? 'text-gray-300 hover:text-white hover:bg-white/10' : 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                  }`}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          )
        })}
        {sessions.length === 0 && (
          <p className="text-xs text-gray-400 p-3">{t('agent.app.no_sessions', '暂无会话')}</p>
        )}
      </div>
    </div>
  )
}
