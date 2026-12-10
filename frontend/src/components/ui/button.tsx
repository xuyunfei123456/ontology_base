import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-6/30 disabled:pointer-events-none disabled:opacity-45 active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary:
          'bg-brand-6 text-white shadow-[0_1px_2px_rgba(161,0,255,0.28)] hover:bg-brand-5 active:bg-brand-7',
        secondary:
          'bg-white text-ink-primary border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:bg-black/[0.025] hover:border-black/[0.12]',
        tinted:
          'bg-brand-6/[0.09] text-brand-7 hover:bg-brand-6/[0.15]',
        ghost:
          'text-ink-secondary hover:bg-black/[0.05] hover:text-ink-primary',
        destructive:
          'bg-[#FF3B30] text-white shadow-[0_1px_2px_rgba(255,59,48,0.25)] hover:bg-[#E0352B]',
        destructiveSoft:
          'bg-[#FF3B30]/[0.09] text-[#D70015] hover:bg-[#FF3B30]/[0.15]',
      },
      size: {
        sm: 'h-8 px-3 text-xs rounded-lg',
        md: 'h-9 px-4 text-[13px] rounded-xl',
        lg: 'h-11 px-5 text-sm rounded-xl',
        pill: 'h-9 px-4 text-[13px] rounded-full',
        icon: 'h-8 w-8 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants }
