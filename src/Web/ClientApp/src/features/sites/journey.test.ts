import { describe, expect, it } from 'vitest'
import { AcCheck, CableCheck, EpoxySupply, PaymentStatus, type SiteDto, SitePhase, type StagePaymentDto } from '@/web-api-client'
import { factsOfStep, journeyOf, lockedBy, needsLetter, type StepKey } from './journey'

const payments = (paid: number[]) =>
  [60, 80, 90, 100].map((stage) => ({ stage, status: paid.includes(stage) ? PaymentStatus.Paid : PaymentStatus.NotRequested }) as StagePaymentDto)

const site = (over: Partial<SiteDto> = {}) =>
  ({
    name: 'موقع',
    contractNumber: '',
    epoxySupply: EpoxySupply.None,
    acUnits: 0,
    powerCable: CableCheck.NotChecked,
    earthCable: CableCheck.NotChecked,
    acCondition: AcCheck.NotChecked,
    needsAc: true,
    inspectionDone: false,
    preparationDone: false,
    inspectionPassed: false,
    preparationPassed: false,
    isDelivered: false,
    phase: SitePhase.NotStarted,
    payments: payments([]),
    ...over,
  }) as SiteDto

/** A site the app never asked for the inspection and the preparation. */
const old = { inspectionPassed: true, preparationPassed: true }
const inspected = { contractNumber: '53', inspectedOn: '2026-05-01', powerCable: CableCheck.Accepted, earthCable: CableCheck.Accepted, acCondition: AcCheck.Accepted, inspectionDone: true, inspectionPassed: true }

const step = (s: SiteDto, key: StepKey) => journeyOf(s).find((x) => x.key === key)!
const states = (s: SiteDto) => Object.fromEntries(journeyOf(s).map((step) => [step.key, step.state]))

describe('journeyOf', () => {
  it('starts a new site on its contract, with the rest later', () => {
    expect(states(site())).toEqual({ contract: 'current', inspection: 'later', preparation: 'later', installation: 'later', handover: 'later', dues: 'later', settled: 'later' })
  })

  it('asks a new site for the preliminary estimate, until its 60% is paid', () => {
    expect(journeyOf(site({ contractNumber: '53' }))[0].missing).toEqual(['preliminaryEstimate'])
    expect(journeyOf(site({ contractNumber: '53', preliminaryEstimate: 289270 }))[0].missing).toEqual([])
    const paid = journeyOf(site({ contractNumber: '53', payments: payments([60]) }))[0]
    expect(paid.missing).toEqual([])
    expect(paid.facts).toContain('preliminaryEstimate')
  })

  it('asks for the final invoice once the device is installed', () => {
    expect(step(site({ ...old }), 'installation').missing).not.toContain('finalInvoice')
    expect(step(site({ ...old, installedOn: '2026-05-01' }), 'installation').missing).toEqual(expect.arrayContaining(['finalInvoice', 'invoiceNumber']))
  })

  it('moves on as the site is paid, installed and handed over', () => {
    const s = site({ ...old, payments: payments([60]), installedOn: '2026-05-01', isDelivered: true })
    expect(states(s)).toMatchObject({ contract: 'done', inspection: 'done', preparation: 'done', installation: 'done', handover: 'done', dues: 'current', settled: 'later' })
  })

  it('asks for the air conditioning facts only once the site has air conditioning', () => {
    expect(step(site(), 'preparation').facts).not.toContain('acInvoiceNumber')
    expect(step(site({ ...inspected, needsAc: false }), 'preparation').facts).not.toContain('acInstalledOn')
    const withAc = step(site({ acSupplier: 'مورد', acUnits: 50000 }), 'preparation')
    expect(withAc.missing).toEqual(expect.arrayContaining(['acInvoiceNumber', 'acInstalledOn']))
    expect(withAc.missing).not.toContain('acUnits')
  })

  it('needs the epoxy quantity only when we supply it', () => {
    expect(journeyOf(site())[0].missing).not.toContain('epoxy')
    expect(journeyOf(site({ epoxySupply: EpoxySupply.OnUs }))[0].missing).toContain('epoxy')
  })
})

describe('the order of the steps', () => {
  it('opens each step once the one before it is finished', () => {
    expect(lockedBy(site(), 'inspectedOn')).toBe('contract')
    expect(lockedBy(site({ contractNumber: '53' }), 'inspectedOn')).toBeUndefined()
    expect(lockedBy(site({ contractNumber: '53' }), 'keysReceivedOn')).toBe('inspection')
    expect(lockedBy(site(inspected), 'keysReceivedOn')).toBeUndefined()
    expect(lockedBy(site(inspected), 'installedOn')).toBe('preparation')
    expect(lockedBy(site({ ...inspected, preparationPassed: true }), 'installedOn')).toBeUndefined()
  })

  it('leaves the device details open, for the letter and the cheque requests', () => {
    expect(lockedBy(site(), 'deviceModel')).toBeUndefined()
  })

  it('asks an old site for neither the inspection nor the preparation', () => {
    const s = site({ ...old, contractNumber: '53' })
    expect(step(s, 'inspection')).toMatchObject({ state: 'done', missing: [] })
    expect(step(s, 'preparation')).toMatchObject({ state: 'done', missing: [] })
  })

  it('asks a step for what it lacks, with the contract number before the inspection', () => {
    expect(factsOfStep(site(), 'inspection')).toEqual(['contractNumber', 'inspectedOn', 'powerCable', 'earthCable', 'acCondition'])
    expect(factsOfStep(site({ ...inspected, epoxyDoneOn: '2026-05-02', needsAc: false }), 'preparation')).toEqual(['leadGlassDoneOn', 'deviceEnteredOn', 'keysReceivedOn'])
  })

  it('needs the letter, and its figures, when a cable is not there', () => {
    const s = site({ ...inspected, earthCable: CableCheck.Missing })
    expect(needsLetter(site(inspected))).toBe(false)
    expect(needsLetter(s)).toBe(true)
    expect(step(s, 'inspection').missing).toEqual(['electricalCable', 'breakerAmps'])
  })

  it('needs the reason when the air conditioning is not acceptable', () => {
    expect(step(site({ ...inspected, acCondition: AcCheck.Rejected }), 'inspection').missing).toEqual(['inspectionNotes'])
  })
})
