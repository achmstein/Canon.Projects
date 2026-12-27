import { AcCheck, EpoxySupply, FoundCheck, PaymentStatus, type SiteDto, SitePhase } from '@/web-api-client'
import type { SiteFieldValues } from './site-fields'

/** A fact a site can be missing. The flows ask for these one small group at a time. */
export type FactKey =
  | 'contractNumber'
  | 'preliminaryEstimate'
  | 'finalInvoice'
  | 'invoiceNumber'
  | 'epoxy'
  | 'deviceModel'
  | 'electricalCable'
  | 'breakerAmps'
  | 'deviceSerial'
  | 'installedOn'
  | 'warrantyMonths'
  | 'acSupplier'
  | 'acInvoiceNumber'
  | 'acUnits'
  | 'acInstalledOn'
  | 'keysReceivedOn'
  | 'inspectedOn'
  | 'powerCable'
  | 'earthingCable'
  | 'storage'
  | 'acCondition'
  | 'structuralChanges'
  | 'inspectionNotes'
  | 'preliminaryDrawing'
  | 'radiologyApprovedOn'
  | 'hospitalApprovedOn'
  | 'executiveDrawing'
  | 'siteReceivedOn'
  | 'contractor'
  | 'estimateNumber'
  | 'estimateSubmittedOn'
  | 'worksStartedOn'
  | 'epoxyDoneOn'
  | 'leadGlassDoneOn'
  | 'deskDoneOn'
  | 'thirdParty'
  | 'deviceEnteredOn'
  | 'siteFinishedOn'
  | 'earthingCertificateOn'
  | 'leakageCertificateOn'

/** The road a site travels, in order. Each step is reached by an event in the real world. */
export type StepKey = 'inspection' | 'drawings' | 'contract' | 'preparation' | 'installation' | 'handover' | 'dues' | 'settled'
export type StepState = 'done' | 'current' | 'later'

export type JourneyStep = {
  key: StepKey
  state: StepState
  /** The facts this step holds, missing or not: what "Edit" asks. */
  facts: FactKey[]
  /** The facts this step still lacks. */
  missing: FactKey[]
}

const hasAc = (site: SiteDto) => site.acUnits > 0 || !!site.acSupplier

/** Either cable was not there at the inspection. */
const cableMissing = (site: SiteDto) => site.powerCable === FoundCheck.NotFound || site.earthingCable === FoundCheck.NotFound

/** The hospital is sent the electricity and earthing letter: a cable was not there, and the site is not prepared yet. */
export const needsLetter = (site: SiteDto) => cableMissing(site) && !site.preparationPassed

/** Which cable the letter is about, as a key under `inspection.letterNeeded`. */
export const missingCables = (site: SiteDto): 'power' | 'earthing' | 'both' =>
  site.earthingCable !== FoundCheck.NotFound ? 'power' : site.powerCable !== FoundCheck.NotFound ? 'earthing' : 'both'

/** The client's approval comes from the facility, the radiology administration, or both: one is enough. */
export const approvalFacts: FactKey[] = ['radiologyApprovedOn', 'hospitalApprovedOn']
export const isApproved = (site: Pick<SiteDto, 'radiologyApprovedOn' | 'hospitalApprovedOn'>) => !!(site.radiologyApprovedOn || site.hospitalApprovedOn)

/** How many things a step still lacks: the two approvals count as one. */
export const missingCount = (missing: FactKey[]) => missing.length - (approvalFacts.every((f) => missing.includes(f)) ? 1 : 0)

/** What the drawings step waits for next, in the order it comes. */
export function drawingsWaitFor(site: SiteDto): 'preliminary' | 'approvals' | 'executive' | 'receipt' {
  if (!site.preliminaryDrawing) return 'preliminary'
  if (!isApproved(site)) return 'approvals'
  return site.executiveDrawing ? 'receipt' : 'executive'
}

/** What a third party may supply for a site: whether the site needs it, and the day it was supplied. */
export const thirdParty = [
  { name: 'ECG', needs: 'needsEcg', done: 'ecgDoneOn' },
  { name: 'UPS', needs: 'needsUps', done: 'upsDoneOn' },
  { name: 'Injector', needs: 'needsInjector', done: 'injectorDoneOn' },
  { name: 'Vitrea', needs: 'needsVitrea', done: 'vitreaDoneOn' },
] as const

type Dated = string | null | undefined
type Parts = { contractorId?: Dated } & Partial<
  Record<
    | 'estimateNumber' | 'estimateSubmittedOn' | 'worksStartedOn' | 'leadGlassDoneOn' | 'epoxyDoneOn' | 'keysReceivedOn'
    | 'acInstalledOn' | 'earthingCertificateOn' | (typeof thirdParty)[number]['done'],
    Dated
  >
> &
  Partial<Record<(typeof thirdParty)[number]['needs'], boolean>>

/** Every part of the preparation is recorded, so the site can be marked finished: the server's own rule. The desk is optional. */
export const partsDone = (v: Parts, needsAc: boolean) =>
  !!(v.contractorId && v.estimateNumber?.trim() && v.estimateSubmittedOn && v.worksStartedOn && v.leadGlassDoneOn) &&
  !!(v.epoxyDoneOn && v.keysReceivedOn && v.earthingCertificateOn) &&
  (!needsAc || !!v.acInstalledOn) &&
  thirdParty.every((p) => !v[p.needs] || !!v[p.done])

/** The contractor submits the final invoice once the device is installed and operating. */
export const invoiceDue = (site: SiteDto) =>
  !!site.installedOn ||
  site.isDelivered || (site.payments.find((p) => p.stage === 80)?.status ?? PaymentStatus.NotRequested) !== PaymentStatus.NotRequested

/**
 * Whether a fact is still to be entered. The estimate is asked for until the 60% it sets is paid, and
 * the air conditioning supplier's invoice only once the units are installed: a new site has none yet.
 */
export function isMissing(site: SiteDto, key: FactKey): boolean {
  switch (key) {
    case 'preliminaryEstimate':
      return site.preliminaryEstimate == null && site.payments.find((p) => p.stage === 60)?.status !== PaymentStatus.Paid
    case 'powerCable':
    case 'earthingCable':
    case 'storage':
    case 'structuralChanges':
      return site[key] === FoundCheck.NotChecked
    case 'contractor':
      return !site.contractorId
    case 'thirdParty':
      return thirdParty.some((p) => site[p.needs] && !site[p.done])
    // Recorded when known: nothing waits for it.
    case 'deviceEnteredOn':
    case 'deskDoneOn':
    case 'invoiceNumber':
      return false
    case 'acCondition':
      return site.acCondition === AcCheck.NotChecked
    case 'inspectionNotes':
      return site.acCondition === AcCheck.Rejected && !site.inspectionNotes
    case 'radiologyApprovedOn':
    case 'hospitalApprovedOn':
      return !isApproved(site)
    case 'inspectedOn':
    case 'preliminaryDrawing':
    case 'executiveDrawing':
    case 'siteReceivedOn':
    case 'estimateNumber':
    case 'estimateSubmittedOn':
    case 'worksStartedOn':
    case 'epoxyDoneOn':
    case 'leadGlassDoneOn':
    case 'siteFinishedOn':
    case 'keysReceivedOn':
    case 'earthingCertificateOn':
    case 'leakageCertificateOn':
      return !site[key]
    case 'contractNumber':
    case 'deviceModel':
    case 'deviceSerial':
    case 'installedOn':
    case 'warrantyMonths':
      return !site[key]
    // What the letter asks the hospital for: needed once there is a letter to send.
    case 'electricalCable':
    case 'breakerAmps':
      return needsLetter(site) && !site[key]
    case 'finalInvoice':
      return invoiceDue(site) && site.finalInvoice == null
    case 'epoxy':
      return site.epoxySupply === EpoxySupply.OnUs && site.epoxyQuantity == null
    case 'acSupplier':
      return !site.acSupplier && (site.acUnits > 0 || (site.needsAc && !site.acInstalledOn && !site.preparationPassed))
    case 'acUnits':
      return !!site.acSupplier && !!site.acInstalledOn && !site.acUnits
    case 'acInvoiceNumber':
      return hasAc(site) && !!site.acInstalledOn && !site.acInvoiceNumber
    case 'acInstalledOn':
      return (hasAc(site) || (site.needsAc && !site.preparationPassed)) && !site.acInstalledOn
  }
}

const inspectionFacts: FactKey[] = ['inspectedOn', 'powerCable', 'earthingCable', 'storage', 'acCondition', 'structuralChanges', 'inspectionNotes']
/** Who does the work and the estimate it is paid from: asked for once the drawings are approved, for the 60% cheque. */
const contractFacts: FactKey[] = ['contractor', 'contractNumber', 'estimateNumber', 'estimateSubmittedOn', 'preliminaryEstimate']
const drawingsFacts: FactKey[] = ['preliminaryDrawing', 'radiologyApprovedOn', 'hospitalApprovedOn', 'executiveDrawing', 'siteReceivedOn']
/** The work on the site itself, which starts once the contractor and the estimate are recorded. The papers around it can come earlier. */
const worksFacts: FactKey[] = [
  'worksStartedOn', 'leadGlassDoneOn', 'deskDoneOn', 'thirdParty', 'epoxyDoneOn', 'keysReceivedOn', 'acInstalledOn', 'deviceEnteredOn', 'siteFinishedOn',
]
/** What only a site going through these steps is asked for. */
const stepOnlyFacts: FactKey[] = [...inspectionFacts, ...drawingsFacts, ...worksFacts, 'estimateNumber', 'estimateSubmittedOn', 'earthingCertificateOn']

const stepFacts: Record<StepKey, (site: SiteDto) => FactKey[]> = {
  // The cable and breaker the device needs go in the letter to the hospital, sent when either cable is not there.
  inspection: (site) => [...inspectionFacts, ...(cableMissing(site) ? (['electricalCable', 'breakerAmps'] as FactKey[]) : [])],
  drawings: () => drawingsFacts,
  contract: () => contractFacts,
  preparation: (site) => [
    'worksStartedOn',
    'leadGlassDoneOn',
    'epoxy',
    'epoxyDoneOn',
    ...(site.needsAc ? (['acInstalledOn'] as FactKey[]) : []),
    'deskDoneOn',
    'thirdParty',
    ...(site.needsAc ? (['acSupplier'] as FactKey[]) : []),
    // Its invoice comes after the units are installed, for its first cheque.
    ...(site.acUnits > 0 || (site.acSupplier && site.acInstalledOn) ? (['acUnits', 'acInvoiceNumber'] as FactKey[]) : []),
    'keysReceivedOn',
    'earthingCertificateOn',
    'deviceEnteredOn',
    'siteFinishedOn',
  ],
  installation: () => ['deviceModel', 'deviceSerial', 'installedOn', 'finalInvoice', 'invoiceNumber'],
  handover: () => ['warrantyMonths'],
  dues: () => [],
  settled: () => [],
}

const stepDone: Record<StepKey, (site: SiteDto) => boolean> = {
  inspection: (site) => site.inspectionPassed,
  drawings: (site) => site.drawingsPassed,
  contract: (site) => site.contractPassed,
  preparation: (site) => site.preparationPassed,
  installation: (site) => !!site.installedOn || site.isDelivered,
  handover: (site) => site.isDelivered,
  dues: (site) => !!site.fundsReceivedOn,
  settled: (site) => site.phase === SitePhase.Completed,
}

export const journeySteps: StepKey[] = ['inspection', 'drawings', 'contract', 'preparation', 'installation', 'handover', 'dues', 'settled']

/** The site moved on before the app asked for this step, so what it lacks is not worth asking for. */
export const isSkipped = (site: SiteDto, step: StepKey) =>
  (step === 'inspection' && site.inspectionPassed && !site.inspectionDone) ||
  (step === 'drawings' && site.drawingsPassed && !site.drawingsDone) ||
  (step === 'contract' && site.contractPassed && !site.contractDone) ||
  (step === 'preparation' && site.preparationPassed && !site.preparationDone)

const recorded = (site: SiteDto, fact: FactKey) => (fact === 'thirdParty' ? thirdParty.some((p) => site[p.done]) : !!site[fact as keyof SiteDto])

/**
 * What to finish before this fact can be recorded, if anything: the server refuses it until then.
 * That is the step before it or, to mark the site finished, the other parts of the preparation.
 * A fact already recorded can always be corrected.
 */
export function lockedBy(site: SiteDto, fact: FactKey): StepKey | 'parts' | undefined {
  if (drawingsFacts.includes(fact)) return site.inspectionPassed || recorded(site, fact) ? undefined : 'inspection'
  if (worksFacts.includes(fact)) {
    if (recorded(site, fact) || site.preparationPassed) return undefined
    if (!site.drawingsPassed) return site.inspectionPassed ? 'drawings' : 'inspection'
    if (!site.contractPassed) return 'contract'
    return fact === 'siteFinishedOn' && !partsDone(site, site.needsAc) ? 'parts' : undefined
  }
  if (fact === 'installedOn') return site.preparationPassed || site.installedOn ? undefined : 'preparation'
  return undefined
}

/** The steps recorded as facts, each by its own short flow. */
export type WorkStep = 'inspection' | 'drawings' | 'contract' | 'preparation' | 'installation'

/** What a step's flow asks: what the step still lacks, or all of it when nothing is missing. */
export function factsOfStep(site: SiteDto, step: WorkStep): FactKey[] {
  const own: FactKey[] =
    step === 'inspection'
      ? inspectionFacts
      : step === 'drawings'
        ? drawingsFacts
        : step === 'contract'
          ? contractFacts
          : step === 'preparation'
            ? stepFacts.preparation(site).filter((f) => f !== 'epoxy' && f !== 'acUnits' && f !== 'acInvoiceNumber')
            : ['deviceModel', 'deviceSerial', 'installedOn']
  // The third-party items are chosen here, and the days nothing waits for offered, until the step is finished.
  const offered = (f: FactKey) =>
    !site.preparationDone && (f === 'thirdParty' || (f === 'deviceEnteredOn' && !site.deviceEnteredOn) || (f === 'deskDoneOn' && !site.deskDoneOn))
  const missing = own.filter((f) => isMissing(site, f) || offered(f))
  return missing.length ? missing : own
}

/** Where the site stands on its road: each step done, current (the first not done) or later, with what it lacks. */
export function journeyOf(site: SiteDto): JourneyStep[] {
  let current = false
  return journeySteps.map((key) => {
    const done = stepDone[key](site)
    const state: StepState = done ? 'done' : current ? 'later' : 'current'
    if (state === 'current') current = true
    const facts = stepFacts[key](site)
    return { key, state, facts, missing: facts.filter((f) => isMissing(site, f) && !(isSkipped(site, key) && stepOnlyFacts.includes(f) && !(f === 'acInstalledOn' && hasAc(site)))) }
  })
}

/** The preparation is long, so its facts are shown in groups. */
const preparationSections: [key: string, facts: FactKey[]][] = [
  ['works', ['worksStartedOn', 'leadGlassDoneOn', 'epoxy', 'epoxyDoneOn', 'acInstalledOn', 'deskDoneOn']],
  ['supplies', ['thirdParty', 'acSupplier', 'acUnits', 'acInvoiceNumber']],
  ['finish', ['keysReceivedOn', 'earthingCertificateOn', 'deviceEnteredOn', 'siteFinishedOn']],
]

/** A step's facts as the site shows them: the preparation in its named groups, any other step in one without a name. */
export function factSections(step: Pick<JourneyStep, 'key' | 'facts'>): { key?: string; facts: FactKey[] }[] {
  if (step.key !== 'preparation') return [{ facts: step.facts }]
  return preparationSections.map(([key, facts]) => ({ key, facts: facts.filter((f) => step.facts.includes(f)) })).filter((s) => s.facts.length > 0)
}

/** The steps the site's page lists. Settling is no work of its own: the cheques beside the steps show it. */
export const shownSteps: StepKey[] = journeySteps.filter((s) => s !== 'settled')

/** The contractor's cheques each step opens. */
export const chequesOf: Partial<Record<StepKey, number[]>> = { contract: [60], handover: [80, 90], dues: [100] }

/** What is ticked off on the site's page, with today as its day; everything else is asked in a small form. */
const tickable: FactKey[] = [
  ...drawingsFacts, 'worksStartedOn', 'leadGlassDoneOn', 'deskDoneOn', 'epoxyDoneOn', 'keysReceivedOn', 'acInstalledOn', 'earthingCertificateOn', 'deviceEnteredOn', 'siteFinishedOn',
]
export const isTickable = (fact: FactKey) => tickable.includes(fact)

/** What ticking a fact records: a drawing is there or not, everything else has its day. */
export const tickPatch = (fact: FactKey, day: string): Partial<SiteFieldValues> => ({ [fact]: fact === 'preliminaryDrawing' || fact === 'executiveDrawing' ? true : day })
