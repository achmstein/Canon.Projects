import { EpoxySupply, PaymentStatus, type SiteDto, SitePhase } from '@/web-api-client'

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
  | 'earthingCertificateOn'
  | 'leakageCertificateOn'

/** The road a site travels, in order. Each step is reached by an event in the real world. */
export type StepKey = 'contract' | 'installation' | 'handover' | 'dues' | 'settled'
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

/** The final invoice comes with the hand-over: it is asked for once the 80% is due. */
export const invoiceDue = (site: SiteDto) =>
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
    case 'keysReceivedOn':
    case 'earthingCertificateOn':
    case 'leakageCertificateOn':
      return !site[key]
    case 'contractNumber':
    case 'deviceModel':
    case 'deviceSerial':
    case 'installedOn':
    case 'electricalCable':
      return !site[key]
    case 'warrantyMonths':
    case 'breakerAmps':
      return !site[key]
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
      return hasAc(site) && !site.acInstalledOn
  }
}

const stepFacts: Record<StepKey, (site: SiteDto) => FactKey[]> = {
  contract: () => ['contractNumber', 'preliminaryEstimate', 'finalInvoice', 'invoiceNumber', 'epoxy'],
  installation: (site) => [
    'keysReceivedOn',
    'deviceModel',
    'electricalCable',
    'breakerAmps',
    'deviceSerial',
    'installedOn',
    'warrantyMonths',
    ...(hasAc(site) ? (['acSupplier', 'acUnits', 'acInvoiceNumber', 'acInstalledOn'] as FactKey[]) : []),
  ],
  handover: () => [],
  dues: () => [],
  settled: () => [],
}

const stepDone: Record<StepKey, (site: SiteDto) => boolean> = {
  contract: (site) => site.payments.find((p) => p.stage === 60)?.status === PaymentStatus.Paid,
  installation: (site) => !!site.installedOn || site.isDelivered,
  handover: (site) => site.isDelivered,
  dues: (site) => !!site.fundsReceivedOn,
  settled: (site) => site.phase === SitePhase.Completed,
}

export const journeySteps: StepKey[] = ['contract', 'installation', 'handover', 'dues', 'settled']

/** Where the site stands on its road: each step done, current (the first not done) or later, with what it lacks. */
export function journeyOf(site: SiteDto): JourneyStep[] {
  let current = false
  return journeySteps.map((key) => {
    const done = stepDone[key](site)
    const state: StepState = done ? 'done' : current ? 'later' : 'current'
    if (state === 'current') current = true
    const facts = stepFacts[key](site)
    return { key, state, facts, missing: facts.filter((f) => isMissing(site, f)) }
  })
}
