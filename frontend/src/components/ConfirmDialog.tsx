import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
} from '@/components/ui'

interface Props {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
  confirmLabel?: string
  error?: string
}

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, confirmLabel, error }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onCancel() }}>
      <DialogContent className="max-w-md" hideClose>
        <DialogHeader className="border-b-0 pb-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF3B30]/[0.1] text-[#D70015] shrink-0">
              <AlertTriangle size={18} strokeWidth={1.75} />
            </span>
            <DialogTitle className="pr-0">{title}</DialogTitle>
          </div>
        </DialogHeader>
        <div className="px-6 pb-5 pt-1">
          <DialogDescription>{message}</DialogDescription>
          {error && (
            <p className="text-[#D70015] text-xs mt-3 bg-[#FF3B30]/[0.07] border border-[#FF3B30]/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" size="sm" onClick={onConfirm}>
            {confirmLabel ?? t('common.confirm_delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
