import { describe, expect, it } from 'vitest'
import ar from '@/locales/ar.json'
import en from '@/locales/en.json'
import { AcCheck, FoundCheck } from '@/web-api-client'
import { type SiteFieldValues } from '@/features/sites/site-fields'
import { factGroups, factLabel, incomplete } from './facts'

const at = (obj: unknown, path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj)

describe('facts', () => {
  // A fact without its text shows its key on screen ("flow.facts.group.keysReceivedOn").
  it('has a screen title and a label in both languages for every fact', () => {
    for (const fact of factGroups.flat())
      for (const locale of [ar, en]) {
        expect(at(locale, `flow.facts.group.${fact}`), `flow.facts.group.${fact}`).toBeTypeOf('string')
        expect(at(locale, factLabel[fact]), factLabel[fact]).toBeTypeOf('string')
      }
  })

  it('holds a screen back while something begun on it is not finished', () => {
    const v = (over: Partial<SiteFieldValues>) => over as SiteFieldValues
    // There is a place, and the device is not stored there yet.
    expect(incomplete('storage', v({ storage: FoundCheck.Found }))).toBe(false)
    expect(incomplete('storage', v({ storage: FoundCheck.Found, storageOn: '' }))).toBe(true)
    expect(incomplete('storage', v({ storage: FoundCheck.Found, storageOn: '2026-05-01' }))).toBe(false)
    expect(incomplete('storage', v({ storage: FoundCheck.NotFound }))).toBe(false)
    expect(incomplete('acCondition', v({ acCondition: AcCheck.Rejected }))).toBe(true)
    expect(incomplete('thirdParty', v({ needsUps: true }))).toBe(false)
    expect(incomplete('thirdParty', v({ needsUps: true, upsDoneOn: '' }))).toBe(true)
    expect(incomplete('epoxyDoneOn', v({ epoxyDoneOn: '' }))).toBe(true)
    expect(incomplete('contractNumber', v({ contractNumber: '' }))).toBe(false)
  })
})
