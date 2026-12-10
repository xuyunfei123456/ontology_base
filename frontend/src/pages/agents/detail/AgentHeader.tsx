import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { AgentDetail } from '@/api/agentDetail'

interface Props {
  agent: AgentDetail
  dirty: boolean
  saving: boolean
}

export default function AgentHeader({ agent, dirty, saving }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <div className="pb-4 mb-5 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => navigate('/agents')}
          className="text-xs font-medium text-ink-secondary hover:text-brand-7 transition-colors"
        >
          &lt; {t('agent.detail.back', 'Agents')}
        </button>
        <span className="text-ink-disabled">/</span>
        <h2 className="text-xl font-semibold tracking-tight text-ink-primary">{agent.name ?? agent.agent_id.slice(0, 8)}</h2>
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 border text-[11px] font-medium ${agent.status === 'archived' ? 'bg-surface-divider text-ink-secondary border-surface-border' : 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'}`}>
          <span className={`w-1.5 h-1.5 ${agent.status === 'archived' ? 'bg-ink-disabled' : 'bg-[#16A34A]'}`} />
          {agent.status === 'archived' ? t('agent.list.status_archived', '已归档') : t('agent.list.status_active', '活跃')}
        </span>
        <span className="text-xs font-mono text-ink-secondary px-2 py-0.5 bg-white border border-surface-border">
          v{agent.version_no ?? '—'}
        </span>
        {dirty && <span className="text-xs font-medium text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5">{t('agent.detail.dirty', '有未保存修改')}</span>}
        {saving && <span className="text-xs font-mono text-ink-secondary">{t('agent.detail.saving', '保存中…')}</span>}
      </div>
    </div>
  )
}
