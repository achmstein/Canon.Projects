import { describe, expect, it } from 'vitest'
import { PaymentStatus, type SiteDto, StageBlocker } from '@/web-api-client'
import { suggestFor } from './flow-store'

const site = (over: object, status = PaymentStatus.Requested, blocker = StageBlocker.None) =>
  ({ id: 's', payments: [{ stage: 60, status, blocker }], acPayments: [], preparationPassed: true, ...over }) as unknown as SiteDto

describe('suggestFor', () => {
  it('starts a new site on its inspection', () => {
    expect(suggestFor(site({ preparationPassed: false }, PaymentStatus.NotRequested, StageBlocker.NotPrepared))).toMatchObject({ kind: 'step', step: 'inspection' })
  })

  it('goes on with the work while a cheque is awaited', () => {
    expect(suggestFor(site({}))).toMatchObject({ kind: 'step', step: 'installation' })
    expect(suggestFor(site({ installedOn: '2026-05-01' }))).toMatchObject({ kind: 'handover' })
    expect(suggestFor(site({ installedOn: '2026-05-01', isDelivered: true }))).toBeUndefined()
  })
})
