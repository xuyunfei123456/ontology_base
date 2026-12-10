import { useState, type Dispatch, type SetStateAction } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch, type UseFormRegister, type UseFormHandleSubmit, type UseFormSetValue } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { modelApi } from '@/api/ontologies'
import ConfirmDialog from '@/components/ConfirmDialog'
import type { ModelConfig } from '@/types/ontology'
import { Trash2, TestTube2, Plus, Pencil, Loader2, Cpu } from 'lucide-react'
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui'

const CONFIG_TYPES = [
  { value: 'llm', labelKey: 'model.config_type_llm' },
  { value: 'ocr', labelKey: 'model.config_type_ocr' },
  { value: 'other', labelKey: 'model.config_type_other' },
]

const PROVIDERS: Record<string, Array<{ value: string; label: string }>> = {
  llm: [
    { value: 'openai', label: 'OpenAI' },
    { value: 'anthropic', label: 'Anthropic' },
    { value: 'compatible', label: 'OpenAI-Compatible' },
  ],
  ocr: [
    { value: 'easyocr', label: 'EasyOCR' },
    { value: 'paddleocr', label: 'PaddleOCR' },
    { value: 'tesseract', label: 'Tesseract' },
    { value: 'external_api', label: 'External OCR API' },
  ],
  other: [
    { value: 'custom', label: 'Custom' },
    { value: 'local_service', label: 'Local Service' },
    { value: 'http_api', label: 'HTTP API' },
  ],
}

const USAGE_TAGS = ['VLM提取', '结构化提取', '宽表分析', 'Ontology Mapping', 'NL-to-Cypher', 'OCR文字提取']

interface ModelFormValues {
  name?: string
  config_type?: 'llm' | 'ocr' | 'other'
  provider?: string
  api_key?: string
  api_base?: string
  models_str?: string
  ocr_enabled?: string
  ocr_lang?: string
  ocr_device?: string
  options_json?: string
}

function modelList(text?: string) {
  return text ? text.split('\n').map((s: string) => s.trim()).filter(Boolean) : []
}

function parseOptions(text?: string) {
  if (!text?.trim()) return {}
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}

function buildPayload(data: ModelFormValues, usageTags: string[]) {
  const options = {
    ...parseOptions(data.options_json),
    usage_tags: usageTags,
    ...(data.config_type === 'ocr' ? {
      enabled: data.ocr_enabled === 'true',
      lang: data.ocr_lang || 'ch',
      device: data.ocr_device || 'cpu',
    } : {}),
  }
  return {
    name: data.name,
    config_type: data.config_type || 'llm',
    provider: data.provider,
    api_key: data.api_key,
    api_base: data.api_base,
    models: modelList(data.models_str),
    options,
  }
}

function typeLabel(type: string | undefined, t: (key: string) => string) {
  const found = CONFIG_TYPES.find(ct => ct.value === (type || 'llm'))
  return found ? t(found.labelKey) : t('model.config_type_llm')
}

export default function ModelsPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ModelConfig | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [testResult, setTestResult] = useState<Record<string, { msg: string; ok: boolean }>>({})
  const [formTags, setFormTags] = useState<string[]>([])
  const { register, handleSubmit, reset, setValue: setCreateValue, control } = useForm<ModelFormValues>({
    defaultValues: { config_type: 'llm', provider: 'openai', ocr_enabled: 'false', ocr_lang: 'ch', ocr_device: 'cpu' },
  })
  const createConfigType = useWatch({ control, name: 'config_type' }) || 'llm'

  const { data: models = [], isLoading } = useQuery({
    queryKey: ['models'], queryFn: () => modelApi.list(),
  })

  const [createError, setCreateError] = useState('')
  const createMut = useMutation({
    mutationFn: (data: ModelFormValues) => modelApi.create(buildPayload(data, formTags)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['models'] }); setShowCreate(false); reset(); setFormTags([]); setCreateError('') },
    onError: (err: unknown) => {
      const err2 = err as { response?: { data?: { detail?: string } }; detail?: string; message?: string }
      setCreateError(err2?.response?.data?.detail || err2?.detail || err2?.message || t('model.save_failed'))
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => modelApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['models'] }); setDeleteTarget(null); setDeleteError('') },
    onError: (err: unknown) => {
      const detail = (err as { detail?: string })?.detail
      setDeleteError(detail === 'MODEL_REFERENCED' ? t('model.delete_failed_referenced') : t('model.delete_failed_generic'))
    },
  })

  const testMut = useMutation({
    mutationFn: (id: string) => modelApi.test(id),
    onSuccess: (res: unknown, id) => {
      const res2 = res as { data?: { ok?: boolean; response?: unknown }; ok?: boolean; response?: unknown }
      const data = res2?.data || res2
      setTestResult(prev => ({
        ...prev,
        [id]: data?.ok === false
          ? { msg: t('model.test_disabled_prefix', { detail: data.response || '' }), ok: false }
          : { msg: t('model.test_ok'), ok: true },
      }))
    },
    onError: (err: unknown, id) => {
      const err2 = err as { detail?: string }
      setTestResult(prev => ({ ...prev, [id]: { msg: err2?.detail || t('model.connection_failed'), ok: false } }))
    },
  })

  // ── 编辑 ──
  const [editTarget, setEditTarget] = useState<ModelConfig | null>(null)
  const [editTags, setEditTags] = useState<string[]>([])
  const { register: regEdit, handleSubmit: handleEditSubmit, setValue, control: editControl } = useForm<ModelFormValues>()
  const editConfigType = useWatch({ control: editControl, name: 'config_type' }) || 'llm'

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ModelFormValues }) => modelApi.update(id, buildPayload(data, editTags)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['models'] }); setEditTarget(null); setEditTags([]) },
  })

  const openEdit = (m: ModelConfig) => {
    const options = m.options || {}
    setEditTarget(m); setEditTags((options.usage_tags as string[]) || [])
    setValue('name', m.name); setValue('config_type', m.config_type || 'llm'); setValue('provider', m.provider)
    setValue('api_base', m.api_base || '')
    setValue('models_str', (m.models || []).join('\n'))
    setValue('ocr_enabled', options.enabled ? 'true' : 'false')
    setValue('ocr_lang', String(options.lang || 'ch'))
    setValue('ocr_device', String(options.device || 'cpu'))
    setValue('options_json', JSON.stringify(
      Object.fromEntries(Object.entries(options).filter(([k]) => !['usage_tags', 'lang', 'device'].includes(k))),
      null,
      2,
    ))
  }

  return (
    <div className="space-y-6">
      {/* ── Apple Clean Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
            {t('model.title')}
          </h2>
          <span className="text-xs font-medium tabular-nums text-ink-disabled px-2 py-0.5 rounded-full bg-black/[0.045]">
            {(models as ModelConfig[]).length}
          </span>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setShowCreate(true)
            reset({ config_type: 'llm', provider: 'openai', ocr_enabled: 'false', ocr_lang: 'ch', ocr_device: 'cpu' })
            setFormTags([])
          }}
        >
          <Plus size={15} strokeWidth={2} />
          <span>{t('model.create')}</span>
        </Button>
      </div>

      {/* ── 2-Column Apple Model Cards ── */}
      {isLoading ? (
        <p className="text-ink-disabled text-sm">{t('common.loading')}</p>
      ) : (models as ModelConfig[]).length === 0 ? (
        <Card className="p-14 text-center space-y-2.5">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-black/[0.04] text-ink-disabled mx-auto">
            <Cpu size={22} strokeWidth={1.75} />
          </span>
          <p className="text-ink-disabled text-sm">{t('model.empty')}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {(models as ModelConfig[]).map(m => (
            <Card key={m.id} className="overflow-hidden flex flex-col justify-between hover:shadow-[0_6px_20px_rgba(0,0,0,0.05)] transition-shadow">
              <div className="p-5 space-y-3.5">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-6/[0.09] text-brand-6 shrink-0">
                    <Cpu size={19} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-[15px] text-ink-primary truncate">{m.name}</h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      {typeLabel(m.config_type, t)} · {m.provider}
                    </p>
                  </div>
                </div>

                {m.api_base && (
                  <p className="text-xs font-mono text-ink-secondary truncate bg-black/[0.03] rounded-xl px-3 py-1.5" title={m.api_base}>
                    {m.api_base}
                  </p>
                )}

                {m.models?.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {m.models.map(mn => (
                      <span key={mn} className="bg-brand-6/[0.08] text-brand-7 font-mono text-[11px] px-2.5 py-0.5 rounded-full">
                        {mn}
                      </span>
                    ))}
                  </div>
                )}

                {((m.options?.usage_tags as string[]) || []).length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {((m.options?.usage_tags as string[]) || []).map((tag: string) => (
                      <span key={tag} className="text-[11px] bg-black/[0.045] text-ink-secondary px-2.5 py-0.5 rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {testResult[m.id] && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs ${
                      testResult[m.id].ok
                        ? 'bg-[#34C759]/[0.1] text-[#1A7F37]'
                        : 'bg-[#FF3B30]/[0.08] text-[#D70015]'
                    }`}
                  >
                    {testResult[m.id].msg}
                  </div>
                )}
              </div>

              <div className="px-5 py-3 bg-[#FAFAFC] border-t border-black/[0.06] flex items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => testMut.mutate(m.id)}
                  disabled={testMut.isPending}
                >
                  <TestTube2 size={13} strokeWidth={1.75} />
                  <span>{t('model.test_short')}</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => openEdit(m)}>
                  <Pencil size={13} strokeWidth={1.75} />
                  <span>{t('common.edit')}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setDeleteError(''); setDeleteTarget(m) }}
                  className="text-[#D70015] hover:bg-[#FF3B30]/[0.08] hover:text-[#D70015]"
                >
                  <Trash2 size={13} strokeWidth={1.75} />
                  <span>{t('common.delete')}</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 新建弹窗 (Radix UI Dialog) */}
      <ModelFormModal
        open={showCreate}
        title={t('model.create')}
        onClose={() => { setShowCreate(false); setCreateError('') }}
        onSubmit={(d: ModelFormValues) => createMut.mutate(d)}
        isPending={createMut.isPending}
        formTags={formTags}
        setFormTags={setFormTags}
        register={register}
        handleSubmit={handleSubmit}
        configType={createConfigType}
        setValue={setCreateValue}
        error={createError}
      />

      {/* 编辑弹窗 (Radix UI Dialog) */}
      <Dialog open={!!editTarget} onOpenChange={(nextOpen) => { if (!nextOpen) setEditTarget(null) }}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('model.edit_title')}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleEditSubmit(d => editTarget && updateMut.mutate({ id: editTarget.id, data: { ...d, api_key: d.api_key || undefined } }))}
            className="flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 space-y-3.5 overflow-y-auto">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.name')} *</label>
                <Input {...regEdit('name', { required: true })} />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.config_type_label')} *</label>
                <Select {...regEdit('config_type', { required: true, onChange: e => setValue('provider', PROVIDERS[e.target.value]?.[0]?.value || 'custom') })}>
                  {CONFIG_TYPES.map(ct => <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">Provider *</label>
                <Select {...regEdit('provider', { required: true })}>
                  {(PROVIDERS[editConfigType] || PROVIDERS.llm).map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.api_key_hint')}</label>
                <Input {...regEdit('api_key')} type="password" autoComplete="new-password" />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.api_base')}</label>
                <Input {...regEdit('api_base')} />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.models_label')}</label>
                <Textarea {...regEdit('models_str')} rows={3} className="font-mono" />
              </div>
              {editConfigType === 'ocr' && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-secondary">{t('model.ocr_enabled_label')}</label>
                    <Select {...regEdit('ocr_enabled')}>
                      <option value="false">{t('model.opt_disabled')}</option>
                      <option value="true">{t('model.opt_enabled')}</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-secondary">{t('model.ocr_lang_label')}</label>
                    <Input {...regEdit('ocr_lang')} placeholder="ch" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-secondary">{t('model.device_label')}</label>
                    <Select {...regEdit('ocr_device')}>
                      <option value="cpu">CPU</option>
                      <option value="gpu">GPU</option>
                    </Select>
                  </div>
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.advanced_json_label')}</label>
                <Textarea {...regEdit('options_json')} rows={3} placeholder={'{"timeout": 30}'} className="font-mono" />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-ink-secondary">{t('model.usage_tags_label')}</label>
                <div className="flex flex-wrap gap-1.5">
                  {USAGE_TAGS.map(tag => {
                    const sel = editTags.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setEditTags(prev => sel ? prev.filter(tg => tg !== tag) : [...prev, tag])}
                        className={`text-xs px-3 py-1 rounded-full transition-colors ${
                          sel
                            ? 'bg-brand-6 text-white font-medium'
                            : 'bg-black/[0.045] text-ink-secondary hover:bg-brand-6/[0.1] hover:text-brand-7'
                        }`}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditTarget(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={updateMut.isPending}>
                {updateMut.isPending && <Loader2 size={13} className="animate-spin" />}
                <span>{t('common.save')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('model.confirm_delete')}
        message={t('model.confirm_delete_msg', { name: deleteTarget?.name })}
        error={deleteError}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        onCancel={() => { setDeleteTarget(null); setDeleteError('') }}
      />
    </div>
  )
}

function ModelFormModal({
  open, title, onClose, onSubmit, isPending, formTags, setFormTags, register, handleSubmit, configType, setValue, error,
}: {
  open: boolean
  title: string
  onClose: () => void
  onSubmit: (values: ModelFormValues) => void
  isPending: boolean
  formTags: string[]
  setFormTags: Dispatch<SetStateAction<string[]>>
  register: UseFormRegister<ModelFormValues>
  handleSubmit: UseFormHandleSubmit<ModelFormValues>
  configType: string
  setValue: UseFormSetValue<ModelFormValues>
  error: string
}) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col overflow-hidden">
          <div className="px-6 py-4 space-y-3.5 overflow-y-auto">
            {error && (
              <div className="rounded-xl p-3 bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 text-[#D70015] text-xs">
                {error}
              </div>
            )}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.name')} *</label>
              <Input {...register('name', { required: true })} />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.config_type_label')} *</label>
              <Select {...register('config_type', { required: true, onChange: e => setValue('provider', PROVIDERS[e.target.value]?.[0]?.value || 'custom') })}>
                {CONFIG_TYPES.map(ct => <option key={ct.value} value={ct.value}>{t(ct.labelKey)}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">Provider *</label>
              <Select {...register('provider', { required: true })}>
                {(PROVIDERS[configType] || PROVIDERS.llm).map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.api_key')}</label>
              <Input {...register('api_key')} type="password" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.api_base')}</label>
              <Input {...register('api_base')} placeholder="https://api.openai.com/v1" />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.models_label')}</label>
              <Textarea {...register('models_str')} rows={3} placeholder={'gpt-4o\ngpt-4o-mini'} className="font-mono" />
            </div>
            {configType === 'ocr' && (
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-secondary">{t('model.ocr_enabled_label')}</label>
                  <Select {...register('ocr_enabled')}>
                    <option value="false">{t('model.opt_disabled')}</option>
                    <option value="true">{t('model.opt_enabled')}</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-secondary">{t('model.ocr_lang_label')}</label>
                  <Input {...register('ocr_lang')} placeholder="ch" />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-secondary">{t('model.device_label')}</label>
                  <Select {...register('ocr_device')}>
                    <option value="cpu">CPU</option>
                    <option value="gpu">GPU</option>
                  </Select>
                </div>
              </div>
            )}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.advanced_json_label')}</label>
              <Textarea {...register('options_json')} rows={3} placeholder={'{"timeout": 30}'} className="font-mono" />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-medium text-ink-secondary">{t('model.usage_tags_label')}</label>
              <div className="flex flex-wrap gap-1.5">
                {[...USAGE_TAGS].map(tag => {
                  const sel = formTags.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setFormTags((prev: string[]) => sel ? prev.filter((tg: string) => tg !== tag) : [...prev, tag])}
                      className={`text-xs px-3 py-1 rounded-full transition-colors ${
                        sel
                          ? 'bg-brand-6 text-white font-medium'
                          : 'bg-black/[0.045] text-ink-secondary hover:bg-brand-6/[0.1] hover:text-brand-7'
                      }`}
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isPending}>
              {isPending && <Loader2 size={13} className="animate-spin" />}
              <span>{t('common.save')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
