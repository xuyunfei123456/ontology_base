import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & { variant?: 'segmented' | 'underline' }
>(({ className, variant = 'segmented', ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      variant === 'segmented'
        ? 'inline-flex items-center gap-1 rounded-xl bg-black/[0.05] p-1 text-ink-secondary max-w-full overflow-x-auto'
        : 'flex items-center gap-1 border-b border-black/[0.08] overflow-x-auto',
      className,
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & { variant?: 'segmented' | 'underline' }
>(({ className, variant = 'segmented', ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-[13px] font-medium transition-all focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
      variant === 'segmented'
        ? 'rounded-lg px-3.5 py-1.5 text-ink-secondary hover:text-ink-primary data-[state=active]:bg-white data-[state=active]:text-ink-primary data-[state=active]:shadow-[0_1px_3px_rgba(0,0,0,0.08),0_1px_1px_rgba(0,0,0,0.04)] data-[state=active]:font-semibold'
        : 'px-3.5 py-2.5 border-b-2 border-transparent text-ink-secondary hover:text-ink-primary data-[state=active]:border-brand-6 data-[state=active]:text-brand-7 data-[state=active]:font-semibold',
      className,
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content ref={ref} className={cn('focus-visible:outline-none', className)} {...props} />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
