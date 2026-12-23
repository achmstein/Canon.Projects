import { AcCheck, CableCheck, EpoxySupply, PaymentStatus, type SiteDto, SitePhase } from '@/web-api-client'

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
  | 'earthCable'
  | 'acCondition'
  | 'inspectionNotes'
  | 'epoxyDoneOn'
  | 'leadGlassDoneOn'
  | 'deviceEnteredOn'
  | 'earthingCertificateOn'
  | 'leakageCertificateOn'

/** The road a site travels, in order. Each step is reached by an event in the real world. */
export type StepKey = 'contract' | 'inspection' | 'preparation' | 'installation' | 'handover' | 'dues' | 'settled'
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

const cableMissing = (site: SiteDto) => site.powerCable === CableCheck.Missing || site.earthCable === CableCheck.Missing

/** The hospital is sent the electricity and earthing letter: a cable was not there, and the site is not prepared yet. */
export const needsLetter = (site: SiteDto) => cableMissing(site) && !site.preparationPassed

/** The contractor submits the final invoice once the device is installed and operating. */
export const invoiceDue = (site: SiteDto) =>
  !!site.installedOn ||
  site.isDelivered || (site.payments.find((p) => p.stage === 80)?.status ?? PaymentStatus.NotRequested) !== PaymentStatus.NotRequested

/**
 * Whether a fact is still to be entered. The estimate is asked for until the 60% it sets is paid, and
 * the air conditioning facts only count once the site has air conditioning.
 */
export function isMissing(site: SiteDto, key: FactKey): boolean {
  switch (key) {
    case 'preliminaryEstimate':
      return site.preliminaryEstimate == null && site.payments.find((p) => p.stage === 60)?.status !== PaymentStatus.Paid
    case 'invoiceNumber':
      return invoiceDue(site) && !site.invoiceNumber
    case 'powerCable':
    case 'earthCable':
      return site[key] === CableCheck.NotChecked
    case 'acCondition':
      return site.acCondition === AcCheck.NotChecked
    case 'inspectionNotes':
      return site.acCondition === AcCheck.Rejected && !site.inspectionNotes
    case 'inspectedOn':
    case 'epoxyDoneOn':
    case 'leadGlassDoneOn':
    case 'deviceEnteredOn':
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
      return site.acUnits > 0 && !site.acSupplier
    case 'acUnits':
      return !!site.acSupplier && !site.acUnits
    case 'acInvoiceNumber':
      return hasAc(site) && !site.acInvoiceNumber
    case 'acInstalledOn':
      return (hasAc(site) || (site.needsAc && !site.preparationPassed)) && !site.acInstalledOn
  }
}

const inspectionFacts: FactKey[] = ['inspectedOn', 'powerCable', 'earthCable', 'acCondition', 'inspectionNotes']
const preparationFacts: FactKey[] = ['epoxyDoneOn', 'leadGlassDoneOn', 'acInstalledOn', 'deviceEnteredOn', 'keysReceivedOn']

const stepFacts: Record<StepKey, (site: SiteDto) => FactKey[]> = {
  contract: () => ['contractNumber', 'preliminaryEstimate', 'epoxy'],
  inspection: () => [...inspectionFacts, 'electricalCable', 'breakerAmps'],
  preparation: (site) => [
    ...preparationFacts.filter((f) => f !== 'acInstalledOn' || site.needsAc),
    ...(hasAc(site) ? (['acSupplier', 'acUnits', 'acInvoiceNumber'] as FactKey[]) : []),
  ],
  installation: () => ['deviceModel', 'deviceSerial', 'installedOn', 'warrantyMonths', 'finalInvoice', 'invoiceNumber'],
  handover: () => [],
  dues: () => [],
  settled: () => [],
}

const stepDone: Record<StepKey, (site: SiteDto) => boolean> = {
  contract: (site) => !!site.contractNumber || site.inspectionPassed,
  inspection: (site) => site.inspectionPassed,
  preparation: (site) => site.preparationPassed,
  installation: (site) => !!site.installedOn || site.isDelivered,
  handover: (site) => site.isDelivered,
  dues: (site) => !!site.fundsReceivedOn,
  settled: (site) => site.phase === SitePhase.Completed,
}

export const journeySteps: StepKey[] = ['contract', 'inspection', 'preparation', 'installation', 'handover', 'dues', 'settled']

/** The site moved on before the app asked for this step, so what it lacks is not worth asking for. */
export const isSkipped = (site: SiteDto, step: StepKey) =>
  (step === 'inspection' && site.inspectionPassed && !site.inspectionDone) || (step === 'preparation' && site.preparationPassed && !site.preparationDone)

/**
 * The step to finish before this fact can be recorded, if any: the server refuses it until then.
 * A fact already recorded can always be corrected.
 */
export function lockedBy(site: SiteDto, fact: FactKey): StepKey | undefined {
  if (inspectionFacts.includes(fact)) return site.contractNumber || site.inspectionPassed ? undefined : 'contract'
  if (preparationFacts.includes(fact)) return site.inspectionPassed || !isMissing(site, fact) ? undefined : 'inspection'
  if (fact === 'installedOn') return site.preparationPassed || site.installedOn ? undefined : 'preparation'
  return undefined
}

/** The steps recorded as facts, each by its own short flow. */
export type WorkStep = 'inspection' | 'preparation' | 'installation'

/** What a step's flow asks: what the step still lacks, or all of it when nothing is missing. */
export function factsOfStep(site: SiteDto, step: WorkStep): FactKey[] {
  const own: FactKey[] =
    step === 'inspection'
      ? ['contractNumber', ...inspectionFacts]
      : step === 'preparation'
        ? preparationFacts.filter((f) => f !== 'acInstalledOn' || site.needsAc)
        : ['deviceModel', 'deviceSerial', 'installedOn', 'warrantyMonths']
  const missing = own.filter((f) => isMissing(site, f))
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
    return { key, state, facts, missing: facts.filter((f) => isMissing(site, f) && !(isSkipped(site, key) && (inspectionFacts.includes(f) || (preparationFacts.includes(f) && !(f === 'acInstalledOn' && hasAc(site)))))) }
  })
}
