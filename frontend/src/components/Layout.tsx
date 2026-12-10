import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useRuntimeDelegationStore } from '@/stores/runtimeDelegationStore'
import { authApi } from '@/api/auth'
import { useUIStore } from '@/stores/uiStore'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Database,
  Workflow,
  Table2,
  Network,
  Sparkles,
  Cpu,
  Settings,
  Search,
  LogOut,
  Globe,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Menu,
} from 'lucide-react'
import { AccentureIcon } from '@/components/icons/AccentureIcon'
import { cn } from '@/lib/utils'

interface SubItem {
  to: string
  exact?: boolean
  icon: React.ElementType
  label: string
}

interface NavItem {
  to: string
  icon: React.ElementType
  label: string
  subItems?: SubItem[]
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const logout = useAuthStore(s => s.logout)
  const user = useAuthStore(s => s.user)
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { lang, setLang } = useUIStore()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dataExpanded, setDataExpanded] = useState(true)
  const [quickQuery, setQuickQuery] = useState('')
  const [quickOpen, setQuickOpen] = useState(false)
  const searchBoxRef = useRef<HTMLDivElement>(null)

  const navItems: NavItem[] = useMemo(() => [
    { to: '/overview', icon: LayoutDashboard, label: t('nav.overview') },
    {
      to: '/data',
      icon: Database,
      label: t('nav.data_management'),
      subItems: [
        { to: '/data', exact: true, icon: Database, label: t('data.title', t('nav.data_management')) },
        { to: '/data/pipelines', icon: Workflow, label: t('nav.data_pipelines') },
        { to: '/data/structured', icon: Table2, label: t('nav.structured_data') },
      ],
    },
    { to: '/ontologies', icon: Network, label: t('nav.ontologies') },
    { to: '/agents', icon: Sparkles, label: t('nav.agents', '智能体') },
    { to: '/models', icon: Cpu, label: t('nav.models') },
    { to: '/settings', icon: Settings, label: t('nav.settings') },
  ], [t])

  const quickDestinations = useMemo(() => [
    { to: '/overview', label: t('nav.overview'), group: lang === 'zh' ? '工作台' : 'Workspace', icon: LayoutDashboard },
    { to: '/ontologies', label: t('nav.ontologies'), group: lang === 'zh' ? '知识' : 'Knowledge', icon: Network },
    { to: '/ontologies/new', label: t('ontology.create'), group: lang === 'zh' ? '快捷' : 'Action', icon: Network },
    { to: '/data', label: t('nav.data_management'), group: lang === 'zh' ? '数据' : 'Data', icon: Database },
    { to: '/data/pipelines', label: t('nav.data_pipelines'), group: lang === 'zh' ? '数据' : 'Data', icon: Workflow },
    { to: '/data/structured', label: t('nav.structured_data'), group: lang === 'zh' ? '数据' : 'Data', icon: Table2 },
    { to: '/agents', label: t('nav.agents', '智能体'), group: lang === 'zh' ? '智能体' : 'Agents', icon: Sparkles },
    { to: '/models', label: t('nav.models'), group: lang === 'zh' ? '平台' : 'Platform', icon: Cpu },
    { to: '/settings', label: t('nav.settings'), group: lang === 'zh' ? '平台' : 'Platform', icon: Settings },
  ], [t, lang])

  const filteredQuick = useMemo(() => {
    const q = quickQuery.trim().toLowerCase()
    if (!q) return quickDestinations
    return quickDestinations.filter(
      item =>
        item.label.toLowerCase().includes(q)
        || item.to.toLowerCase().includes(q)
        || item.group.toLowerCase().includes(q),
    )
  }, [quickDestinations, quickQuery])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setQuickOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const isActive = (to: string, exact = false) =>
    exact ? location.pathname === to : location.pathname === to || location.pathname.startsWith(to + '/')

  const isGroupActive = (item: NavItem) =>
    isActive(item.to) || (item.subItems?.some(s => isActive(s.to, s.exact)) ?? false)

  const isPipelineBuilder = /^\/data\/pipelines\/[^/]+$/.test(location.pathname)
    && !['/data/pipelines/connections', '/data/pipelines/datasets', '/data/pipelines/transforms', '/data/pipelines/curated'].includes(location.pathname)

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (filteredQuick.length > 0) {
      navigate(filteredQuick[0].to)
      setQuickQuery('')
      setQuickOpen(false)
      setMobileOpen(false)
    }
  }

  const handleLogout = () => {
    void authApi.logout().finally(() => {
      logout()
      useRuntimeDelegationStore.getState().clear()
      navigate('/login')
    })
  }

  const userInitial = (user?.username || 'A').slice(0, 1).toUpperCase()

  const sidebarContent = (isMobileDrawer = false) => {
    const isCompact = collapsed && !isMobileDrawer
    return (
      <div className="flex flex-col h-full">
        {/* Top-left EIKM4AI Brand Wordmark & Icon */}
        <div
          className={cn(
            'flex shrink-0 border-b border-black/[0.05]',
            isCompact ? 'h-16 items-center justify-center px-2' : 'items-start justify-between gap-2 px-4 py-3.5',
          )}
        >
          {isCompact ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-6/[0.08] hover:bg-brand-6/[0.14] transition-all duration-150 hover:scale-105 focus:outline-none"
              title={lang === 'zh' ? '展开侧边栏' : 'Expand sidebar'}
              aria-label={lang === 'zh' ? '展开侧边栏' : 'Expand sidebar'}
            >
              <AccentureIcon size={18} />
            </button>
          ) : (
            <Link
              to="/overview"
              onClick={() => setMobileOpen(false)}
              className="flex flex-col min-w-0 flex-1 group focus:outline-none"
              aria-label="EIKM4AI"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="font-brand font-medium text-[17px] tracking-[-0.01em] text-ink-primary leading-none select-none truncate">
                  EIKM4AI
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-6/[0.08] shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <AccentureIcon size={16} />
                </span>
              </span>
              <span className="font-brand mt-1.5 text-[11px] font-normal leading-[1.35] text-ink-secondary select-none">
                Enterprise Intellege Knowledge Management For AI
              </span>
            </Link>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:bg-black/[0.05] hover:text-ink-primary transition-colors"
              aria-label="Close navigation"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          ) : !isCompact ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-disabled hover:bg-black/[0.05] hover:text-ink-primary transition-colors"
              title={lang === 'zh' ? '收起侧边栏' : 'Collapse sidebar'}
            >
              <PanelLeftClose size={16} strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        {/* Spotlight-style Quick Search */}
        {!isCompact && (
          <div ref={searchBoxRef} className="relative px-3 pt-3 pb-2">
            <form
              onSubmit={handleQuickSubmit}
              className="flex items-center gap-2 h-9 px-3 rounded-xl bg-black/[0.045] hover:bg-black/[0.06] focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-6/20 focus-within:shadow-sm transition-all"
            >
              <Search size={14} strokeWidth={1.75} className="text-ink-disabled shrink-0" />
              <input
                value={quickQuery}
                onFocus={() => setQuickOpen(true)}
                onChange={e => { setQuickQuery(e.target.value); setQuickOpen(true) }}
                placeholder={lang === 'zh' ? '快速搜索模块…' : 'Search modules…'}
                aria-label={lang === 'zh' ? '快速导航' : 'Quick navigation'}
                className="flex-1 min-w-0 bg-transparent border-0 text-[12.5px] text-ink-primary placeholder:text-ink-disabled focus:outline-none focus:ring-0 focus:shadow-none"
              />
              {quickQuery && (
                <button
                  type="button"
                  onClick={() => setQuickQuery('')}
                  className="text-ink-disabled hover:text-ink-primary"
                >
                  <X size={13} strokeWidth={1.75} />
                </button>
              )}
            </form>

            {quickOpen && (
              <div className="absolute left-3 right-3 top-[calc(100%+4px)] rounded-2xl bg-white/95 backdrop-blur-xl border border-black/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.12)] z-50 py-1.5 overflow-hidden">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-disabled">
                  {lang === 'zh' ? '快捷跳转' : 'Quick Jump'}
                </div>
                {filteredQuick.length === 0 ? (
                  <p className="px-3 py-3 text-xs text-ink-disabled text-center">
                    {lang === 'zh' ? '未找到匹配模块' : 'No matching module'}
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto px-1">
                    {filteredQuick.map(dest => {
                      const Icon = dest.icon
                      return (
                        <button
                          key={dest.to}
                          type="button"
                          onClick={() => {
                            navigate(dest.to)
                            setQuickQuery('')
                            setQuickOpen(false)
                            setMobileOpen(false)
                          }}
                          className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left hover:bg-brand-6/[0.08] transition-colors"
                        >
                          <Icon size={15} strokeWidth={1.75} className="text-brand-6 shrink-0" />
                          <span className="flex-1 text-xs font-medium text-ink-primary truncate">{dest.label}</span>
                          <span className="text-[10px] text-ink-disabled">{dest.group}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Primary Sidebar Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {!isCompact && (
            <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-medium text-ink-disabled">
              {lang === 'zh' ? '工作区' : 'Workspace'}
            </div>
          )}

          {navItems.map(item => {
            const Icon = item.icon
            const active = isGroupActive(item)
            const hasSubs = !!item.subItems?.length
            const subsOpen = hasSubs && !isCompact && (dataExpanded || active)

            if (hasSubs) {
              return (
                <div key={item.to} className="space-y-0.5">
                  <div className="flex items-center">
                    <Link
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      title={isCompact ? item.label : undefined}
                      className={cn(
                        'flex-1 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] transition-all duration-150',
                        isCompact && 'justify-center px-0',
                        active
                          ? 'bg-brand-6/[0.1] text-brand-7 font-semibold'
                          : 'text-ink-secondary hover:bg-black/[0.04] hover:text-ink-primary font-medium',
                      )}
                    >
                      <Icon
                        size={17}
                        strokeWidth={1.75}
                        className={cn('shrink-0', active ? 'text-brand-6' : 'text-ink-secondary')}
                      />
                      {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
                    </Link>
                    {!isCompact && (
                      <button
                        type="button"
                        onClick={() => setDataExpanded(v => !v)}
                        aria-label="Toggle sub-navigation"
                        className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-disabled hover:bg-black/[0.04] hover:text-ink-primary transition-colors"
                      >
                        {subsOpen ? <ChevronDown size={14} strokeWidth={1.75} /> : <ChevronRight size={14} strokeWidth={1.75} />}
                      </button>
                    )}
                  </div>

                  {subsOpen && (
                    <div className="ml-4 pl-3 border-l border-black/[0.07] space-y-0.5 py-0.5">
                      {item.subItems!.map(sub => {
                        const SubIcon = sub.icon
                        const subActive = isActive(sub.to, sub.exact)
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors',
                              subActive
                                ? 'bg-brand-6/[0.09] text-brand-7 font-semibold'
                                : 'text-ink-secondary hover:bg-black/[0.04] hover:text-ink-primary',
                            )}
                          >
                            <SubIcon
                              size={14}
                              strokeWidth={1.75}
                              className={cn('shrink-0', subActive ? 'text-brand-6' : 'text-ink-disabled')}
                            />
                            <span className="truncate">{sub.label}</span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            }

            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                title={isCompact ? item.label : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] transition-all duration-150',
                  isCompact && 'justify-center px-0',
                  active
                    ? 'bg-brand-6/[0.1] text-brand-7 font-semibold'
                    : 'text-ink-secondary hover:bg-black/[0.04] hover:text-ink-primary font-medium',
                )}
              >
                <Icon
                  size={17}
                  strokeWidth={1.75}
                  className={cn('shrink-0', active ? 'text-brand-6' : 'text-ink-secondary')}
                />
                {!isCompact && <span className="truncate">{item.label}</span>}
              </Link>
            )
          })}
        </nav>

        {/* Bottom Utility & Account Footer */}
        <div className="p-3 border-t border-black/[0.06] space-y-2 shrink-0">
          {isCompact && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-full h-9 rounded-xl flex items-center justify-center text-ink-secondary hover:bg-black/[0.05] hover:text-ink-primary transition-colors"
              title={lang === 'zh' ? '展开侧边栏' : 'Expand sidebar'}
            >
              <PanelLeftOpen size={17} strokeWidth={1.75} />
            </button>
          )}

          {!isCompact && user?.username && (
            <div
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-black/[0.03]"
              title={user.email || user.username}
            >
              <span className="w-7 h-7 rounded-full bg-brand-1 text-brand-7 text-xs font-semibold flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium text-ink-primary truncate leading-tight">{user.username}</p>
                {user.role && (
                  <p className="text-[11px] text-ink-disabled truncate leading-tight mt-0.5 capitalize">{user.role}</p>
                )}
              </div>
            </div>
          )}

          <div className={cn('flex items-center gap-1.5', isCompact && 'flex-col')}>
            <button
              type="button"
              onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 h-8 rounded-xl text-xs font-medium text-ink-secondary hover:bg-black/[0.05] hover:text-ink-primary transition-colors',
                isCompact ? 'w-full' : 'px-2.5 bg-white border border-black/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.02)]',
              )}
              title={lang === 'zh' ? 'Switch to English' : '切换为中文'}
            >
              <Globe size={14} strokeWidth={1.75} />
              {!isCompact && <span>{lang === 'zh' ? 'EN' : '中文'}</span>}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 h-8 rounded-xl text-xs font-medium text-ink-secondary hover:bg-[#FF3B30]/[0.08] hover:text-[#D70015] transition-colors',
                isCompact ? 'w-full' : 'flex-1 px-2.5',
              )}
              title={t('nav.logout')}
            >
              <LogOut size={14} strokeWidth={1.75} />
              {!isCompact && <span>{t('nav.logout')}</span>}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-surface-layout text-ink-primary">
      {/* Desktop macOS Frosted Glass Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col sticky top-0 h-screen bg-[#FBFBFD]/85 backdrop-blur-2xl border-r border-black/[0.07] shrink-0 transition-[width] duration-200 z-30',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/25 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full bg-[#FBFBFD]/95 backdrop-blur-2xl border-r border-black/[0.08] shadow-2xl z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-20 h-14 px-4 bg-[#FBFBFD]/85 backdrop-blur-xl border-b border-black/[0.07] flex items-center justify-between">
          <Link to="/overview" className="flex flex-col min-w-0">
            <span className="flex items-center gap-2">
              <span className="font-brand font-medium text-[17px] tracking-[-0.01em] text-ink-primary leading-none">EIKM4AI</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-brand-6/[0.08] shrink-0">
                <AccentureIcon size={14} />
              </span>
            </span>
            <span className="font-brand text-[10px] font-normal leading-tight text-ink-secondary truncate mt-0.5">
              Enterprise Intellege Knowledge Management For AI
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-primary hover:bg-black/[0.05]"
            aria-label="Open menu"
          >
            <Menu size={19} strokeWidth={1.75} />
          </button>
        </header>

        <main className={isPipelineBuilder ? 'flex-1 w-full h-[calc(100vh-3.5rem)] md:h-screen flex flex-col overflow-hidden' : 'flex-1 w-full'}>
          <div className={isPipelineBuilder ? 'w-full flex-1 min-h-0 flex flex-col p-3 sm:p-4' : 'max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-10 py-7'}>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
