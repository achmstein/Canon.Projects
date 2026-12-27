import { type ReactNode } from 'react'
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { WithInfo } from '@/components/info-tip'
import { type Flow, startText, useFlow } from './flow-store'

type Primary = {
  label: string
  disabled?: boolean
  pending?: boolean
  onClick?: () => void
}

/**
 * One screen of a flow: where it is (dots), one question, and one big button at the bottom where
 * the thumb is. On a phone the flow is a bottom sheet; wider, a small dialog.
 */
export function FlowFrame({
  title,
  hint,
  info,
  at,
  of,
  onBack,
  primary,
  secondary,
  children,
}: {
  title: ReactNode
  /** A fact this question needs in sight, such as the site it is about. */
  hint?: ReactNode
  /** What the answer leads to, behind the title's ⓘ. */
  info?: ReactNode
  /** This screen's place among the flow's screens, from 0. */
  at?: number
  of?: number
  onBack?: () => void
  primary?: Primary
  /** A quieter way out, under the main button ("Not yet"). */
  secondary?: ReactNode
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const heading = (
    <DialogTitle className='text-xl leading-snug font-semibold tracking-tight'>
      {title}
    </DialogTitle>
  )
  return (
    <form
      className='flex min-h-0 flex-col gap-5'
      onSubmit={(e) => {
        e.preventDefault()
        if (primary && !primary.disabled && !primary.pending)
          primary.onClick?.()
      }}
    >
      {/* Back and the progress dots, only when there is somewhere to go back to or more than one step. */}
      {(onBack || (of != null && of > 1)) && (
        <div className='-mb-2 flex items-center gap-2'>
          {onBack ? (
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='-ms-2 size-8 rounded-full'
              onClick={onBack}
              aria-label={t('flow.back')}
            >
              <ArrowLeft className='size-4 rtl:rotate-180' />
            </Button>
          ) : (
            <span className='size-8' />
          )}
          {of != null && of > 1 && (
            <div
              className='flex flex-1 justify-center gap-1.5'
              aria-label={t('flow.stepOf', { at: (at ?? 0) + 1, of })}
            >
              {Array.from({ length: of }).map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300',
                    i === at
                      ? 'w-6 bg-primary'
                      : i < (at ?? 0)
                        ? 'w-1.5 bg-primary/60'
                        : 'w-1.5 bg-muted-foreground/25'
                  )}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className='space-y-1.5'>
        {info ? <WithInfo info={info}>{heading}</WithInfo> : heading}
        {hint ? (
          <DialogDescription className='text-sm text-muted-foreground'>
            {hint}
          </DialogDescription>
        ) : (
          <DialogDescription className='sr-only'>{title}</DialogDescription>
        )}
      </div>

      {children && <div className='grid grid-cols-1 gap-4'>{children}</div>}

      {(primary || secondary) && (
        <div className='sticky bottom-0 -mx-5 grid gap-2 bg-background px-5 pt-2 sm:static sm:mx-0 sm:px-0'>
          {primary && (
            <Button
              type='submit'
              size='lg'
              className='h-12 w-full rounded-xl text-base'
              disabled={primary.disabled || primary.pending}
            >
              {primary.pending && <Spinner />}
              {primary.label}
            </Button>
          )}
          {secondary}
        </div>
      )}
    </form>
  )
}

/** A flow's last screen: what was done, anything to do with it (print), and the next step, if any. */
export function FlowDone({
  title,
  detail,
  children,
  next,
}: {
  title: ReactNode
  detail?: ReactNode
  children?: ReactNode
  next?: Flow
}) {
  const { t } = useTranslation()
  const { start, close } = useFlow()
  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-col items-center gap-3 pt-2 text-center'>
        <span className='flex size-14 animate-in items-center justify-center rounded-full bg-success/15 text-success duration-300 zoom-in-50'>
          <CheckCircle2 className='size-8' />
        </span>
        <div className='space-y-1'>
          <DialogTitle className='text-xl font-semibold tracking-tight'>
            {title}
          </DialogTitle>
          <DialogDescription
            className={cn(
              'text-sm text-muted-foreground',
              !detail && 'sr-only'
            )}
          >
            {detail ?? title}
          </DialogDescription>
        </div>
      </div>
      {children}
      {next ? (
        <div className='rounded-2xl border bg-muted/40 p-4'>
          <div className='mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground'>
            <Sparkles className='size-3.5' />
            {t('flow.nextUp')}
          </div>
          <div className='grid grid-cols-1 gap-2'>
            <Button
              size='lg'
              className='h-12 w-full rounded-xl text-base'
              onClick={() => start(next)}
            >
              {t(...startText(next))}
            </Button>
            <Button variant='ghost' className='w-full' onClick={close}>
              {t('flow.later')}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size='lg'
          variant='outline'
          className='h-12 w-full rounded-xl text-base'
          onClick={close}
        >
          {t('flow.close')}
        </Button>
      )}
    </div>
  )
}
