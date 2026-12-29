import { describe, expect, it } from 'vitest'
import { AcCheck, EpoxySupply, FoundCheck, PaymentStatus, type SiteDto, SitePhase, type StagePaymentDto } from '@/web-api-client'
import { acChequesOf, sectionInHand, chequesOf, drawingsWaitFor, factSections, factsOfStep, missingCables, missingCount, tickPatch, withItem, journeyOf, lockedBy, needsLetter, partsDone, type StepKey } from './journey'

const payments = (paid: number[]) =>
  [60, 80, 90, 100].map((stage) => ({ stage, status: paid.includes(stage) ? PaymentStatus.Paid : PaymentStatus.NotRequested }) as StagePaymentDto)

const site = (over: Partial<SiteDto> = {}) =>
  ({
    name: 'موقع',
    contractNumber: '',
    epoxySupply: EpoxySupply.None,
    thirdParty: [],
    acUnits: 0,
    powerCable: FoundCheck.NotChecked,
    earthingCable: FoundCheck.NotChecked,
    storage: FoundCheck.NotChecked,
    structuralChanges: FoundCheck.NotChecked,
    drawingsDone: false,
    drawingsPassed: false,
    contractDone: false,
    contractPassed: false,
    acCondition: AcCheck.NotChecked,
    needsAc: true,
    inspectionDone: false,
    preparationDone: false,
    inspectionPassed: false,
    preparationPassed: false,
    entryDone: false,
    entryPassed: false,
    installationDone: false,
    installationPassed: false,
    isDelivered: false,
    phase: SitePhase.NotStarted,
    payments: payments([]),
    ...over,
  }) as SiteDto

/** A site the app never asked for the inspection and the preparation. */
const old = { contractorId: 'c', inspectionPassed: true, drawingsPassed: true, contractPassed: true, preparationPassed: true, entryPassed: true }
const inspected = {
  inspectedOn: '2026-05-01',
  powerCable: FoundCheck.Found,
  earthingCable: FoundCheck.Found,
  storage: FoundCheck.NotFound,
  structuralChanges: FoundCheck.NotFound,
  acCondition: AcCheck.Accepted,
  inspectionDone: true,
  inspectionPassed: true,
}
const drawn = { ...inspected, preliminaryDrawing: true, radiologyApprovedOn: '2026-05-02', hospitalApprovedOn: '2026-05-02', executiveDrawing: true, siteReceivedOn: '2026-05-02', drawingsDone: true, drawingsPassed: true }
const contracted = { ...drawn, contractorId: 'c', estimateSubmittedOn: '2026-05-03', preliminaryEstimate: 1, contractDone: true, contractPassed: true }
/** Every part of the preparation but the last: the site finished. */
const worked = {
  ...contracted,
  worksStartedOn: '2026-05-03',
  leadGlassDoneOn: '2026-05-03',
  epoxyDoneOn: '2026-05-03',
  electricityDoneOn: '2026-05-03',
  keysReceivedOn: '2026-05-03',
  acInstalledOn: '2026-05-03',
  earthingCertificateOn: '2026-05-03',
}

const step = (s: SiteDto, key: StepKey) => journeyOf(s).find((x) => x.key === key)!
const states = (s: SiteDto) => Object.fromEntries(journeyOf(s).map((step) => [step.key, step.state]))

describe('journeyOf', () => {
  it('starts a new site on its inspection, with the rest later', () => {
    expect(states(site())).toEqual({ inspection: 'current', drawings: 'later', contract: 'later', preparation: 'later', entry: 'later', installation: 'later', handover: 'later', dues: 'later', settled: 'later' })
  })

  it('asks a new site for the preliminary estimate, until its 60% is paid', () => {
    expect(step(site(), 'contract').missing).toContain('preliminaryEstimate')
    expect(step(site({ preliminaryEstimate: 289270 }), 'contract').missing).not.toContain('preliminaryEstimate')
    const paid = step(site({ payments: payments([60]) }), 'contract')
    expect(paid.missing).not.toContain('preliminaryEstimate')
    expect(paid.facts).toContain('preliminaryEstimate')
  })

  it('asks for the final invoice once the device is installed and handed over', () => {
    expect(step(site({ ...old }), 'handover').missing).not.toContain('finalInvoice')
    expect(step(site({ ...old, installedOn: '2026-05-01', isDelivered: true }), 'handover').missing).toEqual(['finalInvoice'])
  })

  it('takes the invoice number when there is one, without missing it', () => {
    const s = step(site({ ...old, installedOn: '2026-05-01', isDelivered: true }), 'handover')
    expect(s.facts).toContain('invoiceNumber')
    expect(s.missing).not.toContain('invoiceNumber')
  })

  it('moves on as the site is paid, installed and handed over', () => {
    const s = site({ ...old, payments: payments([60]), installedOn: '2026-05-01', installationPassed: true, isDelivered: true })
    expect(states(s)).toMatchObject({ inspection: 'done', drawings: 'done', contract: 'done', preparation: 'done', entry: 'done', installation: 'done', handover: 'done', dues: 'current', settled: 'later' })
  })

  it('asks for the air conditioning supplier in the preparation, takes its value at any time, and misses it once the units are installed', () => {
    const fresh = step(site(), 'preparation')
    expect(fresh.missing).toEqual(expect.arrayContaining(['acSupplier', 'acInstalledOn']))
    expect(fresh.facts).toContain('acUnits')
    expect(fresh.missing).not.toContain('acUnits')
    expect(step(site({ acSupplier: 'مورد' }), 'preparation').missing).not.toContain('acUnits')
    expect(step(site({ acSupplier: 'مورد', acInstalledOn: '2026-05-01' }), 'preparation').missing).toContain('acUnits')
    // Its invoice's number is optional.
    expect(step(site({ acSupplier: 'مورد', acInstalledOn: '2026-05-01' }), 'preparation').missing).not.toContain('acInvoiceNumber')
    expect(step(site({ ...inspected, needsAc: false }), 'preparation').facts).not.toContain('acSupplier')
    expect(step(site({ ...inspected, needsAc: false }), 'preparation').facts).not.toContain('acInstalledOn')
  })

  it('needs the epoxy quantity only when we supply it', () => {
    expect(step(site(), 'preparation').missing).not.toContain('epoxy')
    expect(step(site({ epoxySupply: EpoxySupply.OnUs }), 'preparation').missing).toContain('epoxy')
  })
})

describe('sectionInHand', () => {
  const inHand = (over: Partial<SiteDto>) => {
    const s = site({ ...contracted, ...over })
    return sectionInHand(s, step(s, 'preparation'))
  }

  it('opens the first group that lacks something, then the next', () => {
    expect(inHand({})).toBe('works')
    expect(inHand({ worksStartedOn: '2026-05-01', leadGlassDoneOn: '2026-05-02', epoxyDoneOn: '2026-05-03' })).toBe('power')
    expect(inHand(worked)).toBe('finish')
  })

  it('folds nothing once the preparation is behind', () => {
    expect(inHand({ ...worked, preparationPassed: true })).toBeUndefined()
  })
})

describe('the order of the steps', () => {
  it('opens each step once the one before it is finished', () => {
    expect(lockedBy(site(), 'inspectedOn')).toBeUndefined()
    expect(lockedBy(site(), 'preliminaryDrawing')).toBe('inspection')
    expect(lockedBy(site(inspected), 'preliminaryDrawing')).toBeUndefined()
    expect(lockedBy(site(), 'keysReceivedOn')).toBe('inspection')
    expect(lockedBy(site(inspected), 'keysReceivedOn')).toBe('drawings')
    expect(lockedBy(site(drawn), 'keysReceivedOn')).toBe('contract')
    expect(lockedBy(site(contracted), 'keysReceivedOn')).toBeUndefined()
    expect(lockedBy(site(drawn), 'deviceEnteredOn')).toBe('contract')
    expect(lockedBy(site(contracted), 'deviceEnteredOn')).toBe('preparation')
    expect(lockedBy(site(contracted), 'thirdParty')).toBe('preparation')
    expect(lockedBy(site({ ...contracted, preparationPassed: true }), 'deviceEnteredOn')).toBeUndefined()
  })

  it('marks the site finished last, whatever the third-party items, which come after it', () => {
    expect(lockedBy(site(contracted), 'siteFinishedOn')).toBe('parts')
    expect(lockedBy(site(worked), 'siteFinishedOn')).toBeUndefined()
    expect(partsDone(worked, true)).toBe(true)
    expect(partsDone({ ...worked, electricityDoneOn: undefined }, true)).toBe(false)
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
    expect(step(s, 'contract')).toMatchObject({ state: 'done', missing: [] })
    expect(step(s, 'preparation')).toMatchObject({ state: 'done', missing: [] })
    expect(step(s, 'entry')).toMatchObject({ state: 'done', missing: [] })
  })

  it('asks a step for what it lacks, and offers what nothing waits for', () => {
    expect(factsOfStep(site(), 'inspection')).toEqual(['inspectedOn', 'powerCable', 'earthingCable', 'storage', 'acCondition', 'structuralChanges'])
    expect(factsOfStep(site({ ...worked, contractNumber: '53', preliminaryEstimate: 1, leadGlassDoneOn: undefined }), 'preparation')).toEqual([
      'leadGlassDoneOn',
      'leadGlass',
      'deskDoneOn',
      'deskNotes',
      'siteFinishedOn',
    ])
    expect(factsOfStep(site({ ...worked, preparationPassed: true }), 'entry')).toEqual(['deviceEnteredOn', 'thirdParty'])
    const entered = site({ ...worked, preparationPassed: true, entryPassed: true, deviceModel: 'X' })
    expect(factsOfStep(entered, 'installation')).toEqual(['deviceSerial', 'warrantyMonths', 'trainingCertificateOn', 'leakageCertificateOn'])
    expect(step(entered, 'installation')).toMatchObject({ state: 'current', missing: ['deviceSerial', 'warrantyMonths'] })
    expect(factsOfStep(site(drawn), 'contract')).toEqual(['contractor', 'contractNumber', 'estimateNumber', 'estimateSubmittedOn', 'preliminaryEstimate'])
    expect(step(site(worked), 'preparation').missing).not.toContain('deskDoneOn')
    expect(factsOfStep(site(inspected), 'drawings')).toContain('siteReceivedOn')
    expect(step(site(drawn), 'drawings')).toMatchObject({ state: 'done', missing: [] })
  })

  it('takes third-party items by name, once each, and waits for none of them', () => {
    expect(withItem(['UPS'], ' ups ')).toEqual(['UPS'])
    expect(withItem([], 'ecg')).toEqual(['ECG'])
    expect(withItem(['UPS'], '  طابعة   أفلام ')).toEqual(['UPS', 'طابعة أفلام'])
    expect(withItem(['UPS'], '  ')).toEqual(['UPS'])
    const s = site({ ...worked, preparationPassed: true, thirdParty: ['طابعة أفلام'] })
    expect(step(s, 'entry').missing).toEqual(['deviceEnteredOn'])
    expect(lockedBy(site({ ...contracted, thirdParty: ['UPS'] }), 'thirdParty')).toBeUndefined()
  })

  it('ticks a drawing as there, and anything else with its day', () => {
    expect(tickPatch('executiveDrawing', '2026-05-01')).toEqual({ executiveDrawing: true })
    expect(tickPatch('keysReceivedOn', '2026-05-01')).toEqual({ keysReceivedOn: '2026-05-01' })
  })

  it('shows every fact of a step once, in its groups', () => {
    for (const s of journeyOf(site({ acSupplier: 'x', acUnits: 1, powerCable: FoundCheck.NotFound }))) {
      expect(factSections(s).flatMap((x) => x.facts).sort()).toEqual([...s.facts].sort())
    }
  })

  it('says what the drawings wait for', () => {
    expect(drawingsWaitFor(site())).toBe('preliminary')
    expect(drawingsWaitFor(site({ preliminaryDrawing: true }))).toBe('approvals')
    expect(missingCount(step(site(inspected), 'drawings').missing)).toBe(4)
    for (const one of [{ radiologyApprovedOn: '2026-05-02' }, { hospitalApprovedOn: '2026-05-02' }]) {
      const s = site({ ...inspected, preliminaryDrawing: true, ...one })
      expect(drawingsWaitFor(s)).toBe('executive')
      expect(step(s, 'drawings').missing).toEqual(['executiveDrawing', 'siteReceivedOn'])
    }
    expect(drawingsWaitFor(site({ ...drawn, executiveDrawing: false }))).toBe('executive')
    expect(drawingsWaitFor(site({ ...drawn, siteReceivedOn: undefined }))).toBe('receipt')
    expect(step(site({ ...drawn, siteReceivedOn: undefined, drawingsDone: false, drawingsPassed: false }), 'drawings')).toMatchObject({ state: 'current', missing: ['siteReceivedOn'] })
    expect(chequesOf.contract).toEqual([60])
    expect(acChequesOf).toEqual({ preparation: 90, handover: 100 })
  })

  it('needs the letter, and its figures, when either cable is not there', () => {
    const s = site({ ...inspected, earthingCable: FoundCheck.NotFound })
    expect(missingCables(s)).toBe('earthing')
    expect(missingCables(site({ ...inspected, powerCable: FoundCheck.NotFound }))).toBe('power')
    expect(missingCables(site({ powerCable: FoundCheck.NotFound, earthingCable: FoundCheck.NotFound }))).toBe('both')
    expect(needsLetter(site(inspected))).toBe(false)
    expect(needsLetter(s)).toBe(true)
    expect(step(s, 'inspection').missing).toEqual(['electricalCable', 'breakerAmps'])
    expect(step(site({ powerCable: FoundCheck.Found }), 'inspection').facts).not.toContain('electricalCable')
  })

  it('needs the reason when the air conditioning is not acceptable', () => {
    expect(step(site({ ...inspected, acCondition: AcCheck.Rejected }), 'inspection').missing).toEqual(['inspectionNotes'])
  })
})
