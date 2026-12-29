import { useState } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import '@/lib/i18n'
import { type SiteFieldValues } from '@/features/sites/site-fields'
import { FactInput } from './fact-fields'

afterEach(cleanup)

function Screen({ start = [] }: { start?: string[] }) {
  const [values, setValues] = useState({ thirdParty: start } as unknown as SiteFieldValues)
  return (
    <>
      <FactInput fact='thirdParty' values={values} set={(patch) => setValues((v) => ({ ...v, ...patch }))} />
      <output>{JSON.stringify(values.thirdParty)}</output>
    </>
  )
}
/** What would be saved now. */
const saved = () => JSON.parse(screen.getByRole('status').textContent) as string[]
const chip = (name: string) => screen.getByRole('button', { name })

describe('the third-party items', () => {
  it('records an item by pressing it, and takes it back the same way', async () => {
    render(<Screen />)
    await userEvent.click(chip('UPS'))
    expect(saved()).toEqual(['UPS'])
    await userEvent.click(chip('UPS'))
    expect(saved()).toEqual([])
  })

  it('adds any other item by its name, which stays to be pressed again', async () => {
    render(<Screen start={['ECG']} />)
    await userEvent.type(screen.getByRole('textbox'), 'Film printer{Enter}')
    expect(saved()).toEqual(['ECG', 'Film printer'])
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')
    await userEvent.click(chip('Film printer'))
    expect(saved()).toEqual(['ECG'])
    expect(chip('Film printer').getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps a name typed and not added', async () => {
    render(<Screen />)
    await userEvent.type(screen.getByRole('textbox'), 'Printer')
    await userEvent.click(chip('ECG'))
    expect(saved()).toEqual(['ECG', 'Printer'])
  })

  it('shows the items a site already has', () => {
    render(<Screen start={['طابعة أفلام']} />)
    expect(chip('طابعة أفلام').getAttribute('aria-pressed')).toBe('true')
  })
})
