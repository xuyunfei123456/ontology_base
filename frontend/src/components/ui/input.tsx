import * as React from 'react'
import { cn } from '@/lib/utils'

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-xl border border-black/[0.1] bg-white px-3 text-[13px] text-ink-primary placeholder:text-ink-disabled transition-all focus:border-brand-6 focus:outline-none focus:ring-4 focus:ring-brand-6/12 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-9 rounded-xl border border-black/[0.1] bg-white px-3 text-[13px] text-ink-primary transition-all focus:border-brand-6 focus:outline-none focus:ring-4 focus:ring-brand-6/12 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Select.displayName = 'Select'

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-black/[0.1] bg-white px-3 py-2 text-[13px] text-ink-primary placeholder:text-ink-disabled transition-all focus:border-brand-6 focus:outline-none focus:ring-4 focus:ring-brand-6/12 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Textarea.displayName = 'Textarea'

export { Input, Select, Textarea }
