import { type ReactNode } from 'react'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { cn } from '@/lib/utils'

export type Choice<T extends string> = {
  value: T
  label: ReactNode
  /** What choosing it means, under its label. */
  hint?: ReactNode
}

/**
 * One answer out of a few, each a card that is all tap target (ui-sdk Radio). Nothing is chosen
 * until the user chooses: pass null. Name it with `aria-label` or `aria-labelledby`.
 */
export function ChoiceCards<T extends string>({
  value,
  onValueChange,
  choices,
  className,
  ...props
}: {
  value: T | null
  onValueChange: (value: T) => void
  choices: Choice<T>[]
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  return (
    <RadioGroup<T>
      value={value}
      onValueChange={(v) => v != null && onValueChange(v)}
      className={cn('grid gap-2', className)}
      {...props}
    >
      {choices.map((c) => (
        <label
          key={c.value}
          className='flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition-colors hover:bg-muted/50 has-[[data-checked]]:border-primary has-[[data-checked]]:bg-primary/5'
        >
          <Radio
            value={c.value}
            className='flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-checked:border-primary'
          >
            <RadioIndicator className='size-2.5 rounded-full bg-primary' />
          </Radio>
          <span className='min-w-0'>
            <span className='block text-sm font-medium'>{c.label}</span>
            {c.hint && <span className='block text-xs text-muted-foreground'>{c.hint}</span>}
          </span>
        </label>
      ))}
    </RadioGroup>
  )
}
