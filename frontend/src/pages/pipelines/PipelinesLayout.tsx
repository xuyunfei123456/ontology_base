import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function PipelinesLayout() {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary leading-tight">
          {t('pipelines.title')}
        </h1>
      </div>
      <Outlet />
    </div>
  )
}
