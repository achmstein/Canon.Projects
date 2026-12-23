import { type ReactNode } from 'react'
import { Toggle } from '@ui-sdk/react/toggle'
import { Check, Plus } from 'lucide-react'

/**
 * Any number of a few things, each a chip to press in or out (ui-sdk Toggle). Name the group with
 * `aria-label` or `aria-labelledby`.
 */
export function PickChips<T extends string>({
  picked,
  onPickedChange,
  choices,
  ...props
}: {
  picked: T[]
  onPickedChange: (value: T, picked: boolean) => void
  choices: { value: T; label: ReactNode }[]
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  return (
    <div role='group' className='flex flex-wrap gap-2' {...props}>
      {choices.map((c) => {
        const on = picked.includes(c.value)
        return (
          <Toggle
            key={c.value}
            pressed={on}
            onPressedChange={(v) => onPickedChange(c.value, v)}
            className='inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'
          >
            {on ? <Check aria-hidden className='size-3.5' /> : <Plus aria-hidden className='size-3.5' />}
            {c.label}
          </Toggle>
        )
      })}
    </div>
  )
}
