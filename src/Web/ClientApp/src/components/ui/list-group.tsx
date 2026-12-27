import { type ReactNode } from 'react'
import { ChevronLeft, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Rows grouped in one rounded card, as a phone's settings list: an optional small heading above,
 * hairlines between rows. The way the app shows a thing's details on every screen size.
 */
export function ListGroup({ title, footer, children, className }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-1.5', className)}>
      {title && <h3 className='px-4 text-xs font-medium tracking-wide text-muted-foreground uppercase'>{title}</h3>}
      <ul className='divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card'>{children}</ul>
      {footer && <p className='px-4 text-xs text-muted-foreground'>{footer}</p>}
    </section>
  )
}

type RowProps = {
  label: ReactNode
  /** What the row holds, at the end. Nothing shows the placeholder instead. */
  value?: ReactNode
  /** Shown, muted, when there is no value ("Add"). */
  placeholder?: ReactNode
  /** A line under the label. */
  hint?: ReactNode
  icon?: LucideIcon
  /** The icon tile's colours, e.g. 'bg-success/15 text-success'. */
  iconClassName?: string
  /** Makes the whole row a button, with a chevron. */
  onClick?: () => void
  /** Something at the end instead of the chevron (a button, a badge). */
  trailing?: ReactNode
  /** Missing: the placeholder reads as a call to add it. */
  missing?: boolean
  /** The value reads left to right (numbers, codes) whatever the page's direction. */
  ltr?: boolean
}

/** One row: label at the start, value at the end; a tap target at least 48px tall when it does something. */
export function ListRow({ label, value, placeholder, hint, icon: Icon, iconClassName, onClick, trailing, missing, ltr }: RowProps) {
  const body = (
    <>
      {Icon && (
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground', iconClassName)}>
          <Icon className='size-4' />
        </span>
      )}
      <span className='min-w-0 flex-1'>
        <span className='line-clamp-2 text-sm'>{label}</span>
        {hint && <span className='block truncate text-xs text-muted-foreground'>{hint}</span>}
      </span>
      {value != null && value !== '' ? (
        <span className='max-w-[55%] truncate text-end text-sm font-medium text-foreground/90' dir={ltr ? 'ltr' : undefined}>
          {value}
        </span>
      ) : (
        placeholder && <span className={cn('shrink-0 text-sm', missing ? 'font-medium text-primary' : 'text-muted-foreground')}>{placeholder}</span>
      )}
      {trailing ?? (onClick && <ChevronLeft className='size-4 shrink-0 text-muted-foreground/60 ltr:rotate-180' />)}
    </>
  )
  const row = 'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-start'
  return (
    <li>
      {onClick ? (
        <button type='button' onClick={onClick} className={cn(row, 'transition-colors hover:bg-muted/50 active:bg-muted')}>
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  )
}
