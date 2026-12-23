import { describe, expect, it } from 'vitest'
import { PaymentStatus, type SiteDto, StageBlocker } from '@/web-api-client'
import { suggestFor, useFlow, workFlow } from './flow-store'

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

describe('workFlow', () => {
  it('offers no work before the preparation is finished', () => {
    expect(workFlow(site({ preparationPassed: false }))).toBeUndefined()
  })
})

describe('starting the preparation', () => {
  it('opens the list on the site page, not questions in a row', () => {
    useFlow.getState().setSiteTab('money')
    useFlow.getState().start({ kind: 'step', siteId: 's', step: 'preparation' })
    expect(useFlow.getState()).toMatchObject({ flow: undefined, landOn: 's', siteTab: 'steps' })
    useFlow.getState().start({ kind: 'step', siteId: 's', step: 'installation' })
    expect(useFlow.getState().flow).toMatchObject({ step: 'installation' })
  })
})
