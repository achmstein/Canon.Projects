import { AcCheck, FoundCheck } from '@/web-api-client'
import { type FactKey, thirdParty } from '@/features/sites/journey'
import { type SiteFieldValues } from '@/features/sites/site-fields'

/** The facts asked together, one small group per screen, in the order they come up on a site. */
export const factGroups: FactKey[][] = [
  ['inspectedOn', 'powerCable', 'earthingCable'],
  ['storage'],
  ['acCondition', 'structuralChanges', 'inspectionNotes'],
  ['preliminaryDrawing', 'radiologyApprovedOn', 'hospitalApprovedOn', 'executiveDrawing', 'siteReceivedOn'],
  ['contractor', 'contractNumber'],
  ['estimateNumber', 'estimateSubmittedOn', 'preliminaryEstimate'],
  ['worksStartedOn', 'leadGlassDoneOn', 'leadGlass', 'epoxyDoneOn', 'deskDoneOn', 'deskNotes'],
  ['electricityDoneOn', 'earthingCertificateOn', 'keysReceivedOn'],
  ['acSupplier', 'acInstalledOn'],
  ['siteFinishedOn'],
  ['epoxy'],
  ['deviceEnteredOn', 'thirdParty'],
  ['deviceModel', 'deviceSerial', 'warrantyMonths'],
  ['trainingCertificateOn', 'leakageCertificateOn'],
  ['electricalCable', 'breakerAmps'],
  ['installedOn'],
  ['finalInvoice', 'invoiceNumber'],
  ['acUnits', 'acInvoiceNumber'],
]

/** The screens for some facts: each group cut down to the facts asked, empty groups left out. */
export const pagesFor = (facts: FactKey[]) => factGroups.map((g) => g.filter((f) => facts.includes(f))).filter((g) => g.length > 0)

/** The label of a fact, as the site's details name it. */
export const factLabel: Record<FactKey, string> = {
  contractNumber: 'sites.contractNumber',
  preliminaryEstimate: 'preparation.estimateAmount',
  finalInvoice: 'money.finalInvoice',
  invoiceNumber: 'sites.invoiceNumber',
  epoxy: 'preparation.epoxySupply',
  deviceModel: 'sites.deviceModel',
  electricalCable: 'sites.electricalCable',
  breakerAmps: 'sites.breakerAmps',
  deviceSerial: 'sites.deviceSerial',
  installedOn: 'sites.installedOn',
  warrantyMonths: 'sites.warrantyMonths',
  acSupplier: 'sites.acSupplier',
  acInvoiceNumber: 'sites.acInvoiceNumber',
  acUnits: 'sites.acInvoice',
  acInstalledOn: 'preparation.ac',
  keysReceivedOn: 'sites.keysReceivedOn',
  inspectedOn: 'inspection.on',
  powerCable: 'inspection.powerCable',
  earthingCable: 'inspection.earthingCable',
  storage: 'inspection.storage',
  structuralChanges: 'inspection.structural',
  acCondition: 'inspection.ac',
  inspectionNotes: 'inspection.notes',
  preliminaryDrawing: 'drawings.preliminary',
  radiologyApprovedOn: 'drawings.radiology',
  hospitalApprovedOn: 'drawings.hospital',
  executiveDrawing: 'drawings.executive',
  siteReceivedOn: 'drawings.received',
  contractor: 'sites.contractor',
  estimateNumber: 'preparation.estimateNumber',
  estimateSubmittedOn: 'preparation.estimateSubmittedOn',
  worksStartedOn: 'preparation.worksStarted',
  deskDoneOn: 'preparation.desk',
  thirdParty: 'preparation.thirdParty',
  siteFinishedOn: 'preparation.finished',
  epoxyDoneOn: 'preparation.epoxy',
  leadGlassDoneOn: 'preparation.leadGlass',
  deviceEnteredOn: 'preparation.deviceEntry',
  earthingCertificateOn: 'documents.earthing',
  leakageCertificateOn: 'documents.leakage',
  trainingCertificateOn: 'documents.training',
  leadGlass: 'preparation.leadGlassValue',
  deskNotes: 'preparation.deskNotes',
  electricityDoneOn: 'preparation.electricity',
}

/** A fact begun and not finished on this screen, which the server would refuse: a ticked day left empty, a reason not given. */
export function incomplete(fact: FactKey, values: SiteFieldValues): boolean {
  switch (fact) {
    case 'storage':
      // No day at all means later; an empty one is still being typed.
      return values.storage === FoundCheck.Found && values.storageOn === ''
    case 'thirdParty':
      return thirdParty.some((p) => values[p.done] === '')
    case 'acCondition':
      return values.acCondition === AcCheck.Rejected && !values.inspectionNotes?.trim()
    default:
      // Only a day is left empty while it is typed; the other fields are empty when they are not known.
      return fact.endsWith('On') && values[fact as keyof SiteFieldValues] === ''
  }
}
