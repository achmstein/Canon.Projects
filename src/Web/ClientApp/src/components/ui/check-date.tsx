import { type ReactNode, useId } from 'react'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Check } from 'lucide-react'
import { today } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DateField } from './date-field'

/** Something done or not (ui-sdk Checkbox), the whole card a tap target. What it opens up goes inside. */
export function CheckCard({
  label,
  checked,
  onCheckedChange,
  labelId,
  children,
}: {
  label: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  labelId?: string
  children?: ReactNode
}) {
  return (
    <div className={cn('rounded-xl border px-4 transition-colors', checked && 'border-success/40 bg-success/5')}>
      <label className='flex min-h-12 cursor-pointer items-center gap-3 py-2.5'>
        <Checkbox
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
          className='flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-checked:border-success data-checked:bg-success data-checked:text-white'
        >
          <CheckboxIndicator>
            <Check aria-hidden className='size-3.5' />
          </CheckboxIndicator>
        </Checkbox>
        <span id={labelId} className='text-sm font-medium'>
          {label}
        </span>
      </label>
      {children}
    </div>
  )
}

/**
 * Something finished on a day (CheckCard and ui-sdk DateInput): ticking it takes today, and the day can
 * then be changed. The value is the ISO day, or null while it is not finished.
 */
export function CheckDate({ label, value, onValueChange }: { label: ReactNode; value: string | null; onValueChange: (value: string | null) => void }) {
  const id = useId()
  const on = value !== null
  return (
    <CheckCard label={label} labelId={id} checked={on} onCheckedChange={(v) => onValueChange(v ? today() : null)}>
      {on && (
        <div className='ms-8 pb-3'>
          {/* Clearing the day while typing keeps the tick: only the checkbox takes it off. */}
          <DateField aria-labelledby={id} className='bg-background' max={today()} value={value || null} onValueChange={(v) => onValueChange(v ?? '')} />
        </div>
      )}
    </CheckCard>
  )
}
