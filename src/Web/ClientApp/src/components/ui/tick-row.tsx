import { type ReactNode, useId } from 'react'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Check, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * A thing to do in a ListGroup (ui-sdk Checkbox): one tap marks it done. Once done it shows its day,
 * and a tap opens it to be changed or taken back, so nothing is lost by a stray tap.
 */
export function TickRow({ label, value, disabled, onTick, onEdit }: { label: ReactNode; value?: ReactNode; disabled?: boolean; onTick: () => void; onEdit: () => void }) {
  const id = useId()
  const done = value != null && value !== ''
  return (
    <li>
      <label className={cn('flex min-h-12 items-center gap-3 px-4 py-2.5 transition-colors', !disabled && 'cursor-pointer hover:bg-muted/50 active:bg-muted')}>
        <Checkbox
          checked={done}
          disabled={disabled}
          aria-labelledby={id}
          onCheckedChange={() => (done ? onEdit() : onTick())}
          className='flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-checked:border-success data-checked:bg-success data-checked:text-white'
        >
          <CheckboxIndicator>
            <Check aria-hidden className='size-3.5' />
          </CheckboxIndicator>
        </Checkbox>
        <span id={id} className={cn('min-w-0 flex-1 text-sm', done && 'text-muted-foreground')}>
          {label}
        </span>
        {done && (
          <span className='flex shrink-0 items-center gap-2 text-sm text-muted-foreground'>
            {value}
            {!disabled && <Pencil aria-hidden className='size-3.5 opacity-60' />}
          </span>
        )}
      </label>
    </li>
  )
}
