// @vitest-environment happy-dom
import { useState } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { today } from '@/lib/format'
import { CheckDate } from './check-date'
import { ChoiceCards } from './choice-cards'
import { PickChips } from './pick-chips'

afterEach(cleanup)

describe('ChoiceCards', () => {
  it('starts with nothing chosen, and takes a tap anywhere on a card', async () => {
    const onChange = vi.fn()
    render(<ChoiceCards aria-label='Cable' value={null} onValueChange={onChange} choices={[{ value: 'a', label: 'There' }, { value: 'b', label: 'Not there', hint: 'Letter' }]} />)
    for (const radio of screen.getAllByRole('radio')) expect(radio.getAttribute('aria-checked')).toBe('false')
    await userEvent.click(screen.getByText('Letter'))
    expect(onChange).toHaveBeenCalledWith('b')
  })
})

describe('CheckDate', () => {
  function Held({ onChange }: { onChange: (v: string | null) => void }) {
    const [value, setValue] = useState<string | null>(null)
    return <CheckDate label='Epoxy' value={value} onValueChange={(v) => (setValue(v), onChange(v))} />
  }

  it('takes today when ticked, and nothing when unticked', async () => {
    const onChange = vi.fn()
    render(<Held onChange={onChange} />)
    await userEvent.click(screen.getByRole('checkbox'))
    expect(onChange).toHaveBeenLastCalledWith(today())
    await userEvent.click(screen.getByRole('checkbox'))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})

describe('PickChips', () => {
  it('presses each chip in and out on its own', async () => {
    const onChange = vi.fn()
    render(<PickChips aria-label='Items' picked={['UPS']} onPickedChange={onChange} choices={[{ value: 'ECG', label: 'ECG' }, { value: 'UPS', label: 'UPS' }]} />)
    expect(screen.getByRole('button', { name: 'UPS' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'ECG' }))
    expect(onChange).toHaveBeenLastCalledWith('ECG', true)
    await userEvent.click(screen.getByRole('button', { name: 'UPS' }))
    expect(onChange).toHaveBeenLastCalledWith('UPS', false)
  })
})
