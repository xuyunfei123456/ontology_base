import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/authStore'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui'
import AgentListPage from './list/AgentListPage'
import ApprovalsPage from '@/pages/admin/ApprovalsPage'
import ToolConnectionsPage from '@/pages/admin/ToolConnectionsPage'

type SectionKey = 'management' | 'approvals' | 'tool-connections'

const SECTIONS: { key: SectionKey; labelKey: string; fallback: string; adminOnly?: boolean }[] = [
  { key: 'management', labelKey: 'agent.list.title', fallback: '智能体管理' },
  { key: 'approvals', labelKey: 'nav.approvals', fallback: '审批', adminOnly: true },
  { key: 'tool-connections', labelKey: 'toolConnections.nav_label', fallback: '工具连接', adminOnly: true },
]

export default function AgentsSectionPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const role = useAuthStore(s => s.user?.role)
  const isAdmin = role === 'admin'
  const visibleSections = SECTIONS.filter(s => !s.adminOnly || isAdmin)
  const requested = searchParams.get('section') as SectionKey | null
  const initialSection: SectionKey = visibleSections.some(s => s.key === requested) ? requested! : 'management'
  const [activeSection, setActiveSection] = useState<SectionKey>(initialSection)

  return (
    <div data-testid="agents-section-page" className="space-y-6">
      <Tabs value={activeSection} onValueChange={v => setActiveSection(v as SectionKey)}>
        <TabsList>
          {visibleSections.map(section => (
            <TabsTrigger
              key={section.key}
              value={section.key}
              data-testid={`agents-section-${section.key}`}
            >
              {t(section.labelKey, section.fallback)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {activeSection === 'management' && <AgentListPage />}
      {activeSection === 'approvals' && isAdmin && <ApprovalsPage />}
      {activeSection === 'tool-connections' && isAdmin && <ToolConnectionsPage />}
    </div>
  )
}
