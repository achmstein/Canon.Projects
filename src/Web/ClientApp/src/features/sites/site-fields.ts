import { type IUpdateSiteCommand, type SiteDto, UpdateSiteCommand } from '@/web-api-client'

/** The facts a site is saved with: everything but its id and version. */
export type SiteFieldValues = Omit<IUpdateSiteCommand, 'id' | 'version'>

/** A site's facts as the update command takes them, read back from the site. */
export function siteFields(site: SiteDto): SiteFieldValues {
  const v = <T>(value: T | null | undefined) => value ?? undefined
  return {
    contractorId: site.contractorId,
    engineerId: v(site.engineerId),
    name: site.name,
    contractNumber: v(site.contractNumber),
    deviceModel: v(site.deviceModel),
    deviceSerial: v(site.deviceSerial),
    installedOn: v(site.installedOn),
    warrantyMonths: v(site.warrantyMonths),
    invoiceNumber: v(site.invoiceNumber),
    electricalCable: v(site.electricalCable),
    breakerAmps: v(site.breakerAmps),
    acSupplier: v(site.acSupplier),
    acInvoiceNumber: v(site.acInvoiceNumber),
    acInstalledOn: v(site.acInstalledOn),
    leadGlass: site.leadGlass,
    acUnits: site.acUnits,
    preliminaryEstimate: v(site.preliminaryEstimate),
    finalInvoice: v(site.finalInvoice),
    inspectedOn: v(site.inspectedOn),
    powerCable: site.powerCable,
    earthCable: site.earthCable,
    acCondition: site.acCondition,
    inspectionNotes: v(site.inspectionNotes),
    epoxyDoneOn: v(site.epoxyDoneOn),
    leadGlassDoneOn: v(site.leadGlassDoneOn),
    deviceEnteredOn: v(site.deviceEnteredOn),
    keysReceivedOn: v(site.keysReceivedOn),
    earthingCertificateOn: v(site.earthingCertificateOn),
    leakageCertificateOn: v(site.leakageCertificateOn),
    isDelivered: site.isDelivered,
    deliveredOn: v(site.deliveredOn),
    handoverHold: v(site.handoverHold),
    fundsReceivedOn: v(site.fundsReceivedOn),
    epoxySupply: site.epoxySupply,
    epoxyQuantity: v(site.epoxyQuantity),
    notes: v(site.notes),
  }
}

/**
 * The update for a few facts: the site as it is, with the changes on top. The server takes the
 * whole site, so a flow that asks one question still sends everything else unchanged.
 */
export const updateCommand = (site: SiteDto, patch: Partial<SiteFieldValues>) =>
  new UpdateSiteCommand({ ...siteFields(site), ...patch, id: site.id, version: site.version })
