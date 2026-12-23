import { describe, expect, it } from 'vitest'
import { AcCheck, EpoxySupply, FoundCheck, PaymentStatus, type SiteDto, SitePhase, type StagePaymentDto } from '@/web-api-client'
import { factSections, factsOfStep, tickPatch, journeyOf, lockedBy, needsLetter, partsDone, type StepKey } from './journey'

const payments = (paid: number[]) =>
  [60, 80, 90, 100].map((stage) => ({ stage, status: paid.includes(stage) ? PaymentStatus.Paid : PaymentStatus.NotRequested }) as StagePaymentDto)

const site = (over: Partial<SiteDto> = {}) =>
  ({
    name: 'موقع',
    contractNumber: '',
    epoxySupply: EpoxySupply.None,
    acUnits: 0,
    cables: FoundCheck.NotChecked,
    storage: FoundCheck.NotChecked,
    structuralChanges: FoundCheck.NotChecked,
    drawingsDone: false,
    drawingsPassed: false,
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
const old = { contractorId: 'c', inspectionPassed: true, drawingsPassed: true, preparationPassed: true }
const inspected = {
  inspectedOn: '2026-05-01',
  cables: FoundCheck.Found,
  storage: FoundCheck.NotFound,
  structuralChanges: FoundCheck.NotFound,
  acCondition: AcCheck.Accepted,
  inspectionDone: true,
  inspectionPassed: true,
}
const drawn = { ...inspected, preliminaryDrawing: true, radiologyApprovedOn: '2026-05-02', hospitalApprovedOn: '2026-05-02', executiveDrawing: true, drawingsDone: true, drawingsPassed: true }
/** Every part of the preparation but the last: the site finished. */
const worked = {
  ...drawn,
  contractorId: 'c',
  estimateNumber: '12',
  estimateSubmittedOn: '2026-05-03',
  worksStartedOn: '2026-05-03',
  leadGlassDoneOn: '2026-05-03',
  deskDoneOn: '2026-05-03',
  epoxyDoneOn: '2026-05-03',
  keysReceivedOn: '2026-05-03',
  acInstalledOn: '2026-05-03',
  earthingCertificateOn: '2026-05-03',
}

const step = (s: SiteDto, key: StepKey) => journeyOf(s).find((x) => x.key === key)!
const states = (s: SiteDto) => Object.fromEntries(journeyOf(s).map((step) => [step.key, step.state]))

describe('journeyOf', () => {
  it('starts a new site on its inspection, with the rest later', () => {
    expect(states(site())).toEqual({ inspection: 'current', drawings: 'later', preparation: 'later', installation: 'later', handover: 'later', dues: 'later', settled: 'later' })
  })

  it('asks a new site for the preliminary estimate, until its 60% is paid', () => {
    expect(step(site(), 'preparation').missing).toContain('preliminaryEstimate')
    expect(step(site({ preliminaryEstimate: 289270 }), 'preparation').missing).not.toContain('preliminaryEstimate')
    const paid = step(site({ payments: payments([60]) }), 'preparation')
    expect(paid.missing).not.toContain('preliminaryEstimate')
    expect(paid.facts).toContain('preliminaryEstimate')
  })

  it('asks for the final invoice once the device is installed', () => {
    expect(step(site({ ...old }), 'installation').missing).not.toContain('finalInvoice')
    expect(step(site({ ...old, installedOn: '2026-05-01' }), 'installation').missing).toEqual(expect.arrayContaining(['finalInvoice', 'invoiceNumber']))
  })

  it('moves on as the site is paid, installed and handed over', () => {
    const s = site({ ...old, payments: payments([60]), installedOn: '2026-05-01', isDelivered: true })
    expect(states(s)).toMatchObject({ inspection: 'done', drawings: 'done', preparation: 'done', installation: 'done', handover: 'done', dues: 'current', settled: 'later' })
  })

  it('asks for the air conditioning facts only once the site has air conditioning', () => {
    expect(step(site(), 'preparation').facts).not.toContain('acInvoiceNumber')
    expect(step(site({ ...inspected, needsAc: false }), 'preparation').facts).not.toContain('acInstalledOn')
    const withAc = step(site({ acSupplier: 'مورد', acUnits: 50000 }), 'preparation')
    expect(withAc.missing).toEqual(expect.arrayContaining(['acInvoiceNumber', 'acInstalledOn']))
    expect(withAc.missing).not.toContain('acUnits')
  })

  it('needs the epoxy quantity only when we supply it', () => {
    expect(step(site(), 'preparation').missing).not.toContain('epoxy')
    expect(step(site({ epoxySupply: EpoxySupply.OnUs }), 'preparation').missing).toContain('epoxy')
  })
})

describe('the order of the steps', () => {
  it('opens each step once the one before it is finished', () => {
    expect(lockedBy(site(), 'inspectedOn')).toBeUndefined()
    expect(lockedBy(site(), 'preliminaryDrawing')).toBe('inspection')
    expect(lockedBy(site(inspected), 'preliminaryDrawing')).toBeUndefined()
    expect(lockedBy(site(), 'keysReceivedOn')).toBe('inspection')
    expect(lockedBy(site(inspected), 'keysReceivedOn')).toBe('drawings')
    expect(lockedBy(site(drawn), 'keysReceivedOn')).toBeUndefined()
    expect(lockedBy(site(drawn), 'installedOn')).toBe('preparation')
    expect(lockedBy(site({ ...drawn, preparationPassed: true }), 'installedOn')).toBeUndefined()
  })

  it('marks the site finished last, once its chosen third-party items are supplied too', () => {
    expect(lockedBy(site(drawn), 'siteFinishedOn')).toBe('parts')
    expect(lockedBy(site(worked), 'siteFinishedOn')).toBeUndefined()
    expect(partsDone({ ...worked, needsUps: true }, true)).toBe(false)
    expect(partsDone({ ...worked, needsUps: true, upsDoneOn: '2026-05-04' }, true)).toBe(true)
    expect(partsDone({ ...worked, acInstalledOn: undefined }, true)).toBe(false)
    expect(partsDone({ ...worked, acInstalledOn: undefined }, false)).toBe(true)
  })

  it('leaves the papers open at any time: the device, the contractor, the estimate', () => {
    expect(lockedBy(site(), 'contractor')).toBeUndefined()
    expect(lockedBy(site(), 'estimateNumber')).toBeUndefined()
    expect(lockedBy(site(), 'deviceModel')).toBeUndefined()
  })

  it('asks an old site for none of the steps before the installation', () => {
    const s = site({ ...old, contractNumber: '53', preliminaryEstimate: 1 })
    expect(step(s, 'inspection')).toMatchObject({ state: 'done', missing: [] })
    expect(step(s, 'drawings')).toMatchObject({ state: 'done', missing: [] })
    expect(step(s, 'preparation')).toMatchObject({ state: 'done', missing: [] })
  })

  it('asks a step for what it lacks, and offers what nothing waits for', () => {
    expect(factsOfStep(site(), 'inspection')).toEqual(['inspectedOn', 'cables', 'storage', 'acCondition', 'structuralChanges'])
    expect(factsOfStep(site({ ...worked, contractNumber: '53', preliminaryEstimate: 1, deskDoneOn: undefined }), 'preparation')).toEqual([
      'deskDoneOn',
      'thirdParty',
      'deviceEnteredOn',
      'siteFinishedOn',
    ])
    expect(factsOfStep(site(drawn), 'preparation')[0]).toBe('contractor')
    expect(factsOfStep(site(inspected), 'drawings')).toContain('siteReceivedOn')
    expect(step(site(drawn), 'drawings')).toMatchObject({ state: 'done', missing: [] })
  })

  it('ticks a drawing as there, and anything else with its day', () => {
    expect(tickPatch('executiveDrawing', '2026-05-01')).toEqual({ executiveDrawing: true })
    expect(tickPatch('keysReceivedOn', '2026-05-01')).toEqual({ keysReceivedOn: '2026-05-01' })
  })

  it('shows every fact of a step once, in its groups', () => {
    for (const s of journeyOf(site({ acSupplier: 'x', acUnits: 1 }))) {
      expect(factSections(s).flatMap((x) => x.facts).sort()).toEqual([...s.facts].sort())
    }
  })

  it('needs the letter, and its figures, when the cables are not there', () => {
    const s = site({ ...inspected, cables: FoundCheck.NotFound })
    expect(needsLetter(site(inspected))).toBe(false)
    expect(needsLetter(s)).toBe(true)
    expect(step(s, 'inspection').missing).toEqual(['electricalCable', 'breakerAmps'])
    expect(step(site({ cables: FoundCheck.Found }), 'inspection').facts).not.toContain('electricalCable')
  })

  it('needs the reason when the air conditioning is not acceptable', () => {
    expect(step(site({ ...inspected, acCondition: AcCheck.Rejected }), 'inspection').missing).toEqual(['inspectionNotes'])
  })
})
