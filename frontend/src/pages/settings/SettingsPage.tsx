import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { settingsApi, usersApi, promptApi } from '@/api/ontologies'
import type { Prompt } from '@/types/ontology'
import ConfirmDialog from '@/components/ConfirmDialog'
import {
  Trash2,
  Plus,
  Pencil,
  X,
  Check,
  Sparkles,
  Search,
  Loader2,
  SlidersHorizontal,
  ShieldCheck,
  Users,
  FileText,
} from 'lucide-react'
import {
  EXTRACTION_RULES,
  VALIDATION_RULES,
  loadRuleStates,
  saveRuleStates,
  loadValidationStates,
  saveValidationStates,
  type ExtractionRuleState,
} from '@/utils/extractionRules'
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Input,
  Select,
  Textarea,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  TableContainer,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui'
import { cn } from '@/lib/utils'

type ActiveTab = 'rules' | 'extraction_rules' | 'users' | 'prompts'

type SettingsUser = { id: string; username: string; email: string; role: string; created_at: string }
type UserUpdatePayload = { username?: string; email?: string; password?: string; role?: string }

export default function SettingsPage() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = useState<ActiveTab>('rules')
  const [ruleValues, setRuleValues] = useState<Record<string, string>>({})
  const [extractStates, setExtractStates] = useState<Record<string, ExtractionRuleState>>(loadRuleStates)
  const [validationStates, setValidationStates] = useState<Record<string, boolean>>(loadValidationStates)
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [userMsg, setUserMsg] = useState('')
  const [editingUserId, setEditingUserId] = useState<string | null>(null)

  const [showPromptModal, setShowPromptModal] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [promptMsg, setPromptMsg] = useState('')
  const [promptMsgIsError, setPromptMsgIsError] = useState(false)
  const [promptName, setPromptName] = useState('')
  const [promptDomain, setPromptDomain] = useState('通用')
  const [promptContent, setPromptContent] = useState('')
  const [promptVersion, setPromptVersion] = useState('1.0')
  const [isGenerating, setIsGenerating] = useState(false)
  const [promptSaving, setPromptSaving] = useState(false)
  const [promptSearch, setPromptSearch] = useState('')
  const [promptDomainFilter, setPromptDomainFilter] = useState('')
  const [deletePromptTarget, setDeletePromptTarget] = useState<Prompt | null>(null)
  const [deleteUserTarget, setDeleteUserTarget] = useState<SettingsUser | null>(null)

  const { register: regUser, handleSubmit: handleUserSubmit, reset: resetUser } =
    useForm<{ username: string; email: string; password: string; role: string }>()
  const { register: regEdit, handleSubmit: handleEditSubmit, reset: resetEdit } =
    useForm<{ username: string; email: string; password: string; role: string }>()

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['settings-rules'],
    queryFn: async () => {
      const data = await settingsApi.getRules()
      const vals: Record<string, string> = {}
      data.forEach(r => { vals[r.rule_key] = r.rule_value })
      setRuleValues(vals)
      return data
    },
  })

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list(),
    enabled: activeTab === 'users',
  })

  const updateMut = useMutation({
    mutationFn: () => settingsApi.updateRules(
      Object.entries(ruleValues).map(([rule_key, rule_value]) => ({ rule_key, rule_value }))
    ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings-rules'] }),
  })

  const createUserMut = useMutation({
    mutationFn: (data: { username: string; email: string; password: string; role: string }) =>
      usersApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setShowCreateUser(false)
      resetUser()
      setUserMsg(t('settings.user_created'))
      setTimeout(() => setUserMsg(''), 3000)
    },
    onError: (e: unknown) => {
      const err = e as { detail?: unknown }
      setUserMsg(t('settings.create_failed', { error: err?.detail || '' }))
    },
  })

  const updateUserMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UserUpdatePayload }) => usersApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setEditingUserId(null)
      setUserMsg(t('settings.user_updated'))
      setTimeout(() => setUserMsg(''), 3000)
    },
    onError: (e: unknown) => {
      const err = e as { detail?: unknown }
      setUserMsg(t('settings.update_failed', { error: err?.detail || '' }))
    },
  })

  const deleteUserMut = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setDeleteUserTarget(null)
    },
  })

  const { data: prompts = [], isLoading: promptsLoading } = useQuery({
    queryKey: ['prompts'],
    queryFn: () => promptApi.list(),
    enabled: activeTab === 'prompts',
  })

  const deletePromptMut = useMutation({
    mutationFn: (id: string) => promptApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prompts'] })
      setDeletePromptTarget(null)
    },
  })

  function openCreatePrompt() {
    setEditingPrompt(null)
    setPromptName(''); setPromptDomain('通用'); setPromptContent(''); setPromptVersion('1.0')
    setPromptMsg(''); setShowPromptModal(true)
  }

  function openEditPrompt(p: Prompt) {
    setEditingPrompt(p)
    setPromptName(p.name); setPromptDomain(p.domain); setPromptContent(p.content); setPromptVersion(p.version || '1.0')
    setPromptMsg(''); setShowPromptModal(true)
  }

  async function handleSavePrompt() {
    if (!promptName.trim() || !promptContent.trim()) return
    setPromptSaving(true)
    try {
      const body = { name: promptName.trim(), domain: promptDomain, content: promptContent.trim(), version: promptVersion }
      if (editingPrompt) {
        await promptApi.update(editingPrompt.id, body)
      } else {
        await promptApi.create(body)
      }
      qc.invalidateQueries({ queryKey: ['prompts'] })
      setShowPromptModal(false)
      setPromptMsgIsError(false)
      setPromptMsg(editingPrompt ? t('settings.prompt_updated') : t('settings.prompt_created'))
      setTimeout(() => setPromptMsg(''), 3000)
    } catch (e: unknown) {
      const err = e as { detail?: unknown; message?: unknown }
      setPromptMsgIsError(true)
      setPromptMsg(t('settings.save_failed_prefix', { error: err?.detail || err?.message || '' }))
    } finally {
      setPromptSaving(false)
    }
  }

  async function handleGenerateTemplate() {
    if (!promptDomain) return
    setIsGenerating(true)
    try {
      const result = await promptApi.generateTemplate(promptDomain)
      setPromptContent((result.content ?? result) as string)
    } catch (e: unknown) {
      const err = e as { detail?: unknown; message?: unknown }
      setPromptMsgIsError(true)
      setPromptMsg(t('settings.generate_failed_prefix', { error: err?.detail || err?.message || '' }))
    } finally {
      setIsGenerating(false)
    }
  }

  function startEditUser(u: SettingsUser) {
    setEditingUserId(u.id)
    resetEdit({ username: u.username, email: u.email ?? '', password: '', role: u.role })
  }

  function updateExtractRule(id: string, patch: Partial<ExtractionRuleState>) {
    setExtractStates(prev => {
      const next = { ...prev, [id]: { ...prev[id], ...patch } }
      saveRuleStates(next)
      return next
    })
  }

  function toggleValidationRule(id: string) {
    setValidationStates(prev => {
      const next = { ...prev, [id]: !prev[id] }
      saveValidationStates(next)
      return next
    })
  }

  const tabs: { key: ActiveTab; icon: React.ElementType; label: string }[] = [
    { key: 'rules', icon: SlidersHorizontal, label: t('settings.rules') },
    { key: 'extraction_rules', icon: ShieldCheck, label: t('settings.tab_extraction') },
    { key: 'users', icon: Users, label: t('settings.tab_users') },
    { key: 'prompts', icon: FileText, label: t('settings.tab_prompts') },
  ]

  const editingUser = editingUserId ? users.find(u => u.id === editingUserId) : null

  return (
    <div className="space-y-6">
      {/* ── Apple Clean Header ── */}
      <div>
        <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
          {t('settings.title')}
        </h2>
      </div>

      {/* ── macOS System Settings Two-Column Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-3 p-2 space-y-1">
          {tabs.map(tab => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-[13px] transition-colors',
                  active
                    ? 'bg-brand-6/[0.1] text-brand-7 font-semibold'
                    : 'text-ink-secondary hover:bg-black/[0.04] hover:text-ink-primary font-medium',
                )}
              >
                <Icon
                  size={16}
                  strokeWidth={1.75}
                  className={cn('shrink-0', active ? 'text-brand-6' : 'text-ink-secondary')}
                />
                <span className="truncate">{tab.label}</span>
              </button>
            )
          })}
        </Card>

        <div className="lg:col-span-9 min-w-0">
          {activeTab === 'rules' && (
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.rules')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading ? (
                  <p className="text-ink-disabled text-sm">{t('common.loading')}</p>
                ) : rules.map(r => (
                  <div key={r.rule_key} className="flex items-center justify-between gap-4 py-2.5 border-b border-black/[0.05] last:border-0">
                    <div>
                      <p className="text-sm font-medium text-ink-primary">{r.rule_label_cn}</p>
                      <p className="text-xs font-mono text-ink-disabled mt-0.5">{r.rule_label_en}</p>
                    </div>
                    {r.editable ? (
                      <Input
                        value={ruleValues[r.rule_key] ?? r.rule_value}
                        onChange={e => setRuleValues(prev => ({ ...prev, [r.rule_key]: e.target.value }))}
                        className="w-28 h-8 font-mono text-right text-sm"
                      />
                    ) : (
                      <span className="text-sm font-mono text-ink-secondary">{r.rule_value}</span>
                    )}
                  </div>
                ))}
                <div className="pt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={() => updateMut.mutate()}
                    disabled={updateMut.isPending}
                  >
                    {t('settings.save')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'extraction_rules' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-ink-primary">{t('settings.llm_constraints')}</h3>
                  <p className="text-xs text-ink-secondary mt-0.5">{t('settings.llm_constraints_desc')}</p>
                </div>
                <Card className="divide-y divide-black/[0.05] overflow-hidden">
                  {EXTRACTION_RULES.map(rule => {
                    const state = extractStates[rule.id] ?? { enabled: rule.default_enabled, value: rule.default_value }
                    return (
                      <div key={rule.id} className="p-4 flex items-start gap-4">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-ink-primary">{i18n.language === 'zh' ? rule.label_cn : rule.label_en}</p>
                          <p className="text-xs text-ink-secondary mt-0.5">{i18n.language === 'zh' ? rule.description_cn : rule.description_en}</p>
                          {rule.has_value && state.enabled && (
                            <div className="flex items-center gap-2 mt-2.5">
                              <span className="text-xs text-ink-secondary">
                                {rule.id === 'min_confidence' ? t('settings.min_confidence') : t('settings.min_docs')}
                              </span>
                              <Input
                                type="number"
                                min={rule.id === 'min_confidence' ? 0.1 : 2}
                                max={rule.id === 'min_confidence' ? 1 : 10}
                                step={rule.id === 'min_confidence' ? 0.05 : 1}
                                value={state.value ?? rule.default_value}
                                onChange={e => updateExtractRule(rule.id, { value: Number(e.target.value) })}
                                className="w-20 h-7 text-xs font-mono"
                              />
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => updateExtractRule(rule.id, { enabled: !state.enabled })}
                          className={`relative inline-flex h-6 w-10 flex-shrink-0 items-center rounded-full transition-colors ${state.enabled ? 'bg-brand-6' : 'bg-black/[0.15]'}`}
                        >
                          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform ${state.enabled ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                        </button>
                      </div>
                    )
                  })}
                </Card>
                <p className="text-xs text-ink-disabled">{t('settings.docs_hint')}</p>
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-ink-primary">{t('settings.quality_rules')}</h3>
                  <p className="text-xs text-ink-secondary mt-0.5">{t('settings.quality_rules_desc')}</p>
                </div>
                <Card className="divide-y divide-black/[0.05] overflow-hidden">
                  {VALIDATION_RULES.map(rule => {
                    const enabled = validationStates[rule.id] ?? true
                    return (
                      <div key={rule.id} className="p-4 flex items-start gap-4">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-ink-primary">{i18n.language === 'zh' ? rule.label_cn : rule.label_en}</p>
                          <p className="text-xs text-ink-secondary mt-0.5">{i18n.language === 'zh' ? rule.description_cn : rule.description_en}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleValidationRule(rule.id)}
                          className={`relative inline-flex h-6 w-10 flex-shrink-0 items-center rounded-full transition-colors ${enabled ? 'bg-brand-6' : 'bg-black/[0.15]'}`}
                        >
                          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform ${enabled ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                        </button>
                      </div>
                    )
                  })}
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'prompts' && (
            <div className="space-y-4">
              <Card className="p-3.5 flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search size={14} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-disabled pointer-events-none" />
                  <Input
                    value={promptSearch}
                    onChange={e => setPromptSearch(e.target.value)}
                    placeholder={t('settings.filter_prompt_ph')}
                    className="h-8 pl-8 pr-7 text-xs w-52"
                  />
                  {promptSearch && (
                    <button
                      type="button"
                      onClick={() => setPromptSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-disabled hover:text-ink-primary"
                    >
                      <X size={13} strokeWidth={1.75} />
                    </button>
                  )}
                </div>
                <Select
                  value={promptDomainFilter}
                  onChange={e => setPromptDomainFilter(e.target.value)}
                  className="h-8 w-auto min-w-[120px] text-xs"
                >
                  <option value="">{t('settings.all_domains')}</option>
                  {['供应链', '法律', '医疗', 'HR', '财务', '教育', '通用', '其他'].map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
                <div className="flex-1" />
                {promptMsg && (
                  <span className={`text-xs ${promptMsgIsError ? 'text-[#D70015]' : 'text-[#1A7F37]'}`}>
                    {promptMsg}
                  </span>
                )}
                <Button type="button" variant="primary" size="sm" onClick={openCreatePrompt}>
                  <Plus size={14} strokeWidth={2} />
                  <span>{t('settings.new_prompt')}</span>
                </Button>
              </Card>

              {promptsLoading ? (
                <Card className="py-10 text-center text-ink-disabled text-sm">{t('common.loading')}</Card>
              ) : prompts.filter(p => {
                const q = promptSearch.toLowerCase()
                const matchSearch = !q || p.name?.toLowerCase().includes(q) || p.id?.toLowerCase().includes(q)
                const matchDomain = !promptDomainFilter || p.domain === promptDomainFilter
                return matchSearch && matchDomain
              }).length === 0 ? (
                <Card className="py-10 text-center text-ink-disabled text-sm">
                  {prompts.length === 0 ? t('settings.no_prompts') : t('settings.no_match_prompts')}
                </Card>
              ) : (
                <TableContainer>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>{t('settings.col_template_id')}</TableHead>
                        <TableHead>{t('settings.prompt_name_label')}</TableHead>
                        <TableHead>{t('wizard.col_domain')}</TableHead>
                        <TableHead>{t('settings.col_version')}</TableHead>
                        <TableHead className="text-right">{t('settings.col_actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {prompts
                        .filter(p => {
                          const q = promptSearch.toLowerCase()
                          const matchSearch = !q || p.name?.toLowerCase().includes(q) || p.id?.toLowerCase().includes(q)
                          const matchDomain = !promptDomainFilter || p.domain === promptDomainFilter
                          return matchSearch && matchDomain
                        })
                        .map(p => (
                          <TableRow key={p.id}>
                            <TableCell className="font-mono text-xs text-ink-disabled" title={p.id}>
                              {p.id?.slice(0, 8)}
                            </TableCell>
                            <TableCell className="font-medium text-ink-primary max-w-[200px] truncate">{p.name}</TableCell>
                            <TableCell>
                              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-black/[0.045] text-ink-secondary font-medium">
                                {p.domain}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs font-mono text-ink-secondary">v{p.version}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center gap-1 justify-end">
                                <button
                                  type="button"
                                  onClick={() => openEditPrompt(p)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-brand-6/[0.08] text-ink-secondary hover:text-brand-7 transition-colors"
                                  title={t('common.edit')}
                                >
                                  <Pencil size={14} strokeWidth={1.75} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletePromptTarget(p)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FF3B30]/[0.08] text-ink-disabled hover:text-[#D70015] transition-colors"
                                  title={t('common.delete')}
                                >
                                  <Trash2 size={14} strokeWidth={1.75} />
                                </button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              <Dialog open={showPromptModal} onOpenChange={(nextOpen) => { if (!nextOpen) setShowPromptModal(false) }}>
                <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
                  <DialogHeader>
                    <DialogTitle>
                      {editingPrompt ? t('settings.edit_prompt_template') : t('settings.new_prompt_template')}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-ink-secondary">{t('settings.prompt_name_label')} *</label>
                        <Input
                          value={promptName}
                          onChange={e => setPromptName(e.target.value)}
                          placeholder={t('settings.prompt_name_ph')}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-ink-secondary">{t('wizard.col_domain')} *</label>
                        <Select value={promptDomain} onChange={e => setPromptDomain(e.target.value)}>
                          {['供应链', '法律', '医疗', 'HR', '财务', '教育', '通用', '其他'].map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-ink-secondary">{t('settings.content_label')} *</label>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleGenerateTemplate}
                          disabled={isGenerating}
                        >
                          {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} strokeWidth={1.75} className="text-brand-6" />}
                          <span>{isGenerating ? t('settings.generating') : t('settings.generate_template')}</span>
                        </Button>
                      </div>
                      <Textarea
                        value={promptContent}
                        onChange={e => setPromptContent(e.target.value)}
                        placeholder={t('settings.content_placeholder')}
                        rows={10}
                        className="font-mono resize-y"
                      />
                    </div>
                    {promptMsg && showPromptModal && (
                      <p className="text-xs text-[#D70015]">{promptMsg}</p>
                    )}
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowPromptModal(false)}>
                      {t('common.cancel')}
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleSavePrompt}
                      disabled={promptSaving || !promptName.trim() || !promptContent.trim()}
                    >
                      {promptSaving && <Loader2 size={13} className="animate-spin" />}
                      <span>{promptSaving ? t('settings.saving') : t('settings.confirm_save')}</span>
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <ConfirmDialog
                open={!!deletePromptTarget}
                title={t('settings.delete_prompt_template_title')}
                message={t('settings.confirm_delete_prompt', { name: deletePromptTarget?.name ?? '' })}
                confirmLabel={deletePromptMut.isPending ? t('settings.deleting') : t('settings.confirm_delete_action')}
                onConfirm={() => deletePromptTarget && deletePromptMut.mutate(deletePromptTarget.id)}
                onCancel={() => setDeletePromptTarget(null)}
              />
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-ink-secondary">{t('settings.users_desc')}</p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => { setShowCreateUser(v => !v); setUserMsg('') }}
                >
                  <Plus size={14} strokeWidth={2} />
                  <span>{t('settings.new_user')}</span>
                </Button>
              </div>

              {userMsg && (
                <p className={`text-xs ${userMsg === t('settings.user_created') || userMsg === t('settings.user_updated') ? 'text-[#1A7F37]' : 'text-[#D70015]'}`}>
                  {userMsg}
                </p>
              )}

              {showCreateUser && (
                <Card className="p-5 border-brand-6/20 bg-brand-1/20">
                  <h4 className="font-semibold text-sm text-ink-primary mb-3.5">{t('settings.create_user')}</h4>
                  <form onSubmit={handleUserSubmit(d => createUserMut.mutate(d))} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input {...regUser('username', { required: true })} placeholder={t('settings.username_required')} className="h-9 text-xs" />
                    <Input {...regUser('email')} placeholder={t('settings.email_optional')} type="email" className="h-9 text-xs" />
                    <Input {...regUser('password', { required: true })} placeholder={t('settings.password_required')} type="password" className="h-9 text-xs" />
                    <Select {...regUser('role')} className="h-9 text-xs">
                      <option value="user">{t('settings.role_user')}</option>
                      <option value="admin">{t('settings.role_admin')}</option>
                    </Select>
                    <div className="sm:col-span-2 flex gap-2 justify-end pt-2">
                      <Button type="button" variant="secondary" size="sm" onClick={() => setShowCreateUser(false)}>
                        {t('common.cancel')}
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={createUserMut.isPending}>
                        {createUserMut.isPending ? t('settings.creating') : t('settings.confirm_create')}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}

              {usersLoading ? (
                <Card className="py-10 text-center text-ink-disabled text-sm">{t('common.loading')}</Card>
              ) : (
                <TableContainer>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>{t('settings.col_username')}</TableHead>
                        <TableHead>{t('settings.col_email')}</TableHead>
                        <TableHead>{t('settings.col_role')}</TableHead>
                        <TableHead>{t('settings.col_created')}</TableHead>
                        <TableHead className="text-right">{t('settings.col_actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map(u => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium text-ink-primary">{u.username}</TableCell>
                          <TableCell className="text-xs text-ink-secondary">{u.email || '—'}</TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex items-center text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                                u.role === 'admin'
                                  ? 'bg-brand-6/[0.12] text-brand-7'
                                  : 'bg-black/[0.045] text-ink-secondary'
                              }`}
                            >
                              {u.role === 'admin' ? t('settings.role_admin') : t('settings.role_user')}
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-ink-secondary">
                            {u.created_at ? new Date(u.created_at).toLocaleDateString(i18n.language === 'zh' ? 'zh-CN' : 'en-US') : '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                type="button"
                                onClick={() => startEditUser(u)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-brand-6/[0.08] text-ink-secondary hover:text-brand-7 transition-colors"
                              >
                                <Pencil size={14} strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteUserTarget(u)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FF3B30]/[0.08] text-ink-disabled hover:text-[#D70015] transition-colors"
                              >
                                <Trash2 size={14} strokeWidth={1.75} />
                              </button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              <Dialog open={!!editingUser} onOpenChange={(nextOpen) => { if (!nextOpen) setEditingUserId(null) }}>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>{t('settings.edit_user')}</DialogTitle>
                  </DialogHeader>
                  <form
                    onSubmit={handleEditSubmit(d => {
                      if (!editingUser) return
                      const payload: UserUpdatePayload = { username: d.username, email: d.email, role: d.role }
                      if (d.password) payload.password = d.password
                      updateUserMut.mutate({ id: editingUser.id, data: payload })
                    })}
                  >
                    <div className="px-6 py-4 space-y-3.5">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-secondary">{t('settings.col_username')}</label>
                        <Input {...regEdit('username', { required: true })} />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-secondary">{t('settings.col_email')}</label>
                        <Input {...regEdit('email')} type="email" />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-secondary">{t('settings.new_password_label')}</label>
                        <Input {...regEdit('password')} type="password" placeholder={t('settings.password_placeholder')} />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-secondary">{t('settings.col_role')}</label>
                        <Select {...regEdit('role')}>
                          <option value="user">{t('settings.role_user')}</option>
                          <option value="admin">{t('settings.role_admin')}</option>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="secondary" size="sm" onClick={() => setEditingUserId(null)}>
                        <X size={13} strokeWidth={1.75} />
                        <span>{t('common.cancel')}</span>
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={updateUserMut.isPending}>
                        <Check size={13} strokeWidth={2} />
                        <span>{t('common.save')}</span>
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>

              <ConfirmDialog
                open={!!deleteUserTarget}
                title={t('settings.confirm_delete_user_title')}
                message={t('settings.confirm_delete_user', { name: deleteUserTarget?.username ?? '' })}
                confirmLabel={deleteUserMut.isPending ? t('settings.deleting') : t('settings.confirm_delete_action')}
                onConfirm={() => deleteUserTarget && deleteUserMut.mutate(deleteUserTarget.id)}
                onCancel={() => setDeleteUserTarget(null)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
