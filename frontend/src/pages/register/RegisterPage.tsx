import { useForm } from 'react-hook-form'
import { useNavigate, Link } from 'react-router-dom'
import { authApi } from '@/api/auth'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { AccentureIcon } from '@/components/icons/AccentureIcon'
import { Button, Input } from '@/components/ui'

export default function RegisterPage() {
  const { register, handleSubmit } = useForm<{ username: string; email: string; password: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (data: { username: string; email: string; password: string }) => {
    setLoading(true)
    setError('')
    try {
      await authApi.register(data.username, data.email, data.password)
      navigate('/login')
    } catch (e: unknown) {
      setError((e as { message?: string })?.message || t('auth.register_failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen apple-mesh-bg flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px] rounded-3xl bg-white/85 backdrop-blur-2xl border border-black/[0.07] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.03)] p-8 sm:p-9">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-6/[0.08] mb-4">
            <AccentureIcon size={26} />
          </div>
          <span className="text-[19px] font-semibold tracking-[-0.03em] text-ink-primary leading-none mb-2">
            accenture
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary mt-1">
            {t('auth.register')}
          </h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">
              {t('auth.username')}
            </label>
            <Input {...register('username', { required: true })} className="h-10" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">
              {t('auth.email')}
            </label>
            <Input {...register('email', { required: true })} type="email" className="h-10" />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">
              {t('auth.password')}
            </label>
            <Input {...register('password', { required: true })} type="password" className="h-10" />
          </div>

          {error && (
            <div className="rounded-xl bg-[#FF3B30]/[0.08] border border-[#FF3B30]/20 px-3.5 py-2.5 text-xs text-[#D70015]">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" disabled={loading} className="w-full mt-2">
            {loading && <Loader2 size={15} className="animate-spin" />}
            <span>{loading ? t('common.loading') : t('auth.register')}</span>
            {!loading && <ArrowRight size={15} strokeWidth={1.75} />}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-black/[0.06] text-xs text-ink-secondary flex items-center justify-center gap-1.5">
          <span>{t('auth.have_account')}</span>
          <Link to="/login" className="text-brand-7 hover:text-brand-6 font-medium">
            {t('auth.login')}
          </Link>
        </div>
      </div>
    </div>
  )
}
