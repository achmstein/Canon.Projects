import { describe, expect, it } from 'vitest'
import { PaymentStatus, PaymentTrack, type SiteDto, StageBlocker } from '@/web-api-client'
import { suggestFor, useFlow, workFlow } from './flow-store'

const site = (over: object, status = PaymentStatus.Requested, blocker = StageBlocker.None) =>
  ({ id: 's', payments: [{ stage: 60, status, blocker }], acPayments: [], inspectionPassed: true, drawingsPassed: true, contractPassed: true, preparationPassed: true, ...over }) as unknown as SiteDto

const fresh = { inspectionPassed: false, drawingsPassed: false, contractPassed: false, preparationPassed: false }

describe('suggestFor', () => {
  it('starts a new site on its inspection', () => {
    expect(suggestFor(site(fresh, PaymentStatus.NotRequested, StageBlocker.NotDrawn))).toMatchObject({ kind: 'step', step: 'inspection' })
  })

  it('asks for the contractor, then the 60%, before the preparation', () => {
    const drawn = { preparationPassed: false }
    expect(suggestFor(site({ ...drawn, contractPassed: false }, PaymentStatus.NotRequested, StageBlocker.NoEstimate))).toMatchObject({ kind: 'step', step: 'contract' })
    expect(suggestFor(site(drawn, PaymentStatus.NotRequested))).toMatchObject({ kind: 'cheque', stage: 60 })
    expect(suggestFor(site(drawn))).toMatchObject({ kind: 'step', step: 'preparation' })
    expect(suggestFor(site(drawn, PaymentStatus.NotRequested, StageBlocker.NotDelivered))).toMatchObject({ kind: 'step', step: 'preparation' })
  })

  it('asks for the A/C invoice only once its cheque is due, then for the cheque', () => {
    const ac = (amountKnown: boolean, blocker = StageBlocker.None) =>
      site({ acSupplier: 'مورد', acPayments: [{ stage: 90, status: PaymentStatus.NotRequested, blocker, amountKnown }] })
    expect(suggestFor(ac(false, StageBlocker.NotInstalled))).toMatchObject({ kind: 'facts', facts: ['acInstalledOn'] })
    expect(suggestFor(ac(false))).toMatchObject({ kind: 'acInvoice' })
    expect(suggestFor(ac(true))).toMatchObject({ kind: 'cheque', track: PaymentTrack.AirConditioning, stage: 90 })
  })

  it('goes on with the work while a cheque is awaited', () => {
    expect(suggestFor(site({}))).toMatchObject({ kind: 'step', step: 'installation' })
    expect(suggestFor(site({ installedOn: '2026-05-01' }))).toMatchObject({ kind: 'handover' })
    expect(suggestFor(site({ installedOn: '2026-05-01', isDelivered: true }))).toBeUndefined()
  })
})

describe('workFlow', () => {
  it('is the first step not done yet', () => {
    expect(workFlow(site(fresh))).toMatchObject({ step: 'inspection' })
    expect(workFlow(site({ ...fresh, inspectionPassed: true }))).toMatchObject({ step: 'drawings' })
    expect(workFlow(site({ contractPassed: false, preparationPassed: false }))).toMatchObject({ step: 'contract' })
    expect(workFlow(site({ preparationPassed: false }))).toMatchObject({ step: 'preparation' })
    expect(workFlow(site({}))).toMatchObject({ step: 'installation' })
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
