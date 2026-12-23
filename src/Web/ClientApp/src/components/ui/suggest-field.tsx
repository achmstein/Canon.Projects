import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@ui-sdk/react/autocomplete'
import { cn } from '@/lib/utils'

/**
 * Free text with suggestions to pick from (ui-sdk Autocomplete): anything typed is kept. `id`
 * goes to the input, so a FieldLabel names it.
 */
export function SuggestField({
  id,
  value,
  onValueChange,
  suggestions,
  className,
  dir,
}: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  suggestions: string[]
  className?: string
  dir?: 'ltr' | 'rtl'
}) {
  return (
    <Autocomplete value={value} onValueChange={(v) => onValueChange(v)} openOnFocus filter='contains'>
      <AutocompleteInput
        id={id}
        dir={dir}
        className={cn(
          'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground md:text-sm dark:bg-input/30',
          'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
          className
        )}
      />
      {/* The list is drawn inside the Field, which stretches its children: its own width has to win. */}
      <AutocompleteContent
        sideOffset={4}
        className='z-50 max-h-(--available-height) w-(--anchor-width)! overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0'
      >
        <AutocompleteList>
          {suggestions.map((s) => (
            <AutocompleteItem
              key={s}
              value={s}
              dir='ltr'
              className='flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground rtl:justify-end'
            >
              {s}
            </AutocompleteItem>
          ))}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  )
}
