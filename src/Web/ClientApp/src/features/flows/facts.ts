import { type FactKey } from '@/features/sites/journey'

/** The facts asked together, one small group per screen, in the order they come up on a site. */
export const factGroups: FactKey[][] = [
  ['contractNumber'],
  ['preliminaryEstimate'],
  ['finalInvoice', 'invoiceNumber'],
  ['epoxy'],
  ['inspectedOn', 'powerCable', 'earthCable'],
  ['acCondition', 'inspectionNotes'],
  ['epoxyDoneOn', 'leadGlassDoneOn', 'acInstalledOn', 'deviceEnteredOn', 'keysReceivedOn'],
  ['deviceModel', 'deviceSerial'],
  ['electricalCable', 'breakerAmps'],
  ['installedOn', 'warrantyMonths'],
  ['acSupplier', 'acUnits'],
  ['acInvoiceNumber'],
  ['earthingCertificateOn', 'leakageCertificateOn'],
]

/** The screens for some facts: each group cut down to the facts asked, empty groups left out. */
export const pagesFor = (facts: FactKey[]) => factGroups.map((g) => g.filter((f) => facts.includes(f))).filter((g) => g.length > 0)

/** The label of a fact, as the site's details name it. */
export const factLabel: Record<FactKey, string> = {
  contractNumber: 'sites.contractNumber',
  preliminaryEstimate: 'money.preliminaryEstimate',
  finalInvoice: 'money.finalInvoice',
  invoiceNumber: 'sites.invoiceNumber',
  epoxy: 'nav.epoxy',
  deviceModel: 'sites.deviceModel',
  electricalCable: 'sites.electricalCable',
  breakerAmps: 'sites.breakerAmps',
  deviceSerial: 'sites.deviceSerial',
  installedOn: 'sites.installedOn',
  warrantyMonths: 'sites.warrantyMonths',
  acSupplier: 'sites.acSupplier',
  acInvoiceNumber: 'sites.acInvoiceNumber',
  acUnits: 'sites.acInvoice',
  acInstalledOn: 'sites.acInstalledOn',
  keysReceivedOn: 'sites.keysReceivedOn',
  inspectedOn: 'inspection.on',
  powerCable: 'inspection.powerCable',
  earthCable: 'inspection.earthCable',
  acCondition: 'inspection.ac',
  inspectionNotes: 'inspection.notes',
  epoxyDoneOn: 'preparation.epoxy',
  leadGlassDoneOn: 'preparation.leadGlass',
  deviceEnteredOn: 'preparation.deviceEntry',
  earthingCertificateOn: 'documents.earthing',
  leakageCertificateOn: 'documents.leakage',
}
