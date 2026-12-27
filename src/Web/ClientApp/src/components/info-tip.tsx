import { type ReactNode } from 'react'
import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * The one place a screen explains itself: a small ⓘ that says why when tapped (phones have no hover).
 * Screens show what to do; the reason, the rule and who is behind it live in here.
 */
export function InfoTip({ children, className }: { children: ReactNode; className?: string }) {
  const { t } = useTranslation()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label={t('common.why')}
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground', className)}
        >
          <Info aria-hidden className='size-4' />
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' collisionPadding={12} className='w-64 space-y-2 rounded-2xl p-4 text-sm leading-relaxed'>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A label, or any heading, with its explanation behind an ⓘ beside it; the ⓘ takes no extra height. */
export function WithInfo({ info, children, className }: { info: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      {children}
      <InfoTip className='-my-2.5'>{info}</InfoTip>
    </div>
  )
}
