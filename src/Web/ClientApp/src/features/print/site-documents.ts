import { EpoxySupply, type SiteDto } from '@/web-api-client'

/** The papers a site can print besides its cheque requests, and what each one needs first. */

export const siteDocuments = ['store-issue', 'electrical', 'warranty', 'cor', 'coico', 'cofcom'] as const
export type SiteDocument = (typeof siteDocuments)[number]

/** The contract's own certificates. They print blank, to fill in by hand, under the contract number. */
export const certificates: SiteDocument[] = ['cor', 'coico', 'cofcom']

/**
 * The models we know. The cable and breaker a site needs depend on its distance from the main
 * panel, so these are only the usual figures, offered as a starting point.
 */
export type DeviceModel = { model: string; slices: number; cable: string; breakerAmps: number }

export const deviceModels: DeviceModel[] = [
  { model: 'AQUILION LIGHTNING', slices: 16, cable: '3x50+1x25', breakerAmps: 150 },
  { model: 'AQUILION PRIME', slices: 160, cable: '3x70+1x35', breakerAmps: 250 },
]

const normal = (v: string) => v.trim().replace(/\s+/g, ' ').toUpperCase()

export const deviceModelNamed = (name: string | null | undefined) =>
  name ? deviceModels.find((m) => normal(m.model) === normal(name)) : undefined

/** Who the papers are addressed to: the hospital, which is what the site is named after. */
export const addresseeOf = (site: SiteDto) => site.name

/** The room each family of models goes in, as the cheque requests name it; known by the model's first word. */
const rooms: [family: RegExp, room: string][] = [
  [/^AQUILION\b/, 'الأشعة المقطعية'],
  [/^VANTAGE\b/, 'الرنين المغناطيسي'],
  [/^(ALPHENIX|INFINIX)\b/, 'القسطرة'],
]

export const roomOf = (model: string | null | undefined) => (model ? rooms.find(([family]) => family.test(normal(model)))?.[1] : undefined)

/** The room being prepared, as the cheque requests' purpose names it: "غرفة الأشعة المقطعية بمستشفى فاقوس العام". */
export function roomText(site: SiteDto): string {
  const room = roomOf(site.deviceModel)
  const what = room ? `غرفة ${room}` : site.deviceModel ? `غرفة جهاز ${site.deviceModel.trim()}` : 'غرفة الجهاز'
  return `${what} ب${addresseeOf(site).trim()}`
}

/** Signs the letters and certificates: the position only. */
export const signatory = { company: 'ميديكال تكنولوجي للتجارة', title: 'مدير المشروعات' }

/** Contract 53's certificates speak of the UPA and the Supplier; 54's and 91's of the GOE and the Contractor. */
export const certificateWording = (contractNumber: string | null | undefined): 'upa' | 'goe' =>
  /\/UPA\//i.test(contractNumber ?? '') ? 'upa' : 'goe'

/**
 * What is still missing before a document can be printed, as keys under `documents.missing`.
 * Empty when it is ready.
 */
export function missingFor(doc: SiteDocument, site: SiteDto): string[] {
  switch (doc) {
    case 'store-issue':
      return site.epoxySupply === EpoxySupply.OnUs && (site.epoxyQuantity ?? 0) > 0 ? [] : ['epoxy']
    case 'electrical':
      return [!site.deviceModel && 'deviceModel', !site.electricalCable && 'electricalCable', !site.breakerAmps && 'breakerAmps'].filter(
        (v): v is string => !!v
      )
    case 'warranty':
      return [
        !site.deviceModel && 'deviceModel',
        !site.deviceSerial && 'deviceSerial',
        // The warranty runs from the hand-over; a site handed over without a day, from its installation.
        !site.warrantyFrom && (site.isDelivered ? 'installedOn' : 'handover'),
        !site.warrantyMonths && 'warrantyMonths',
      ].filter((v): v is string => !!v)
    case 'cor':
    case 'coico':
    case 'cofcom':
      return []
  }
}

export const siteDocumentUrl = (siteId: string, doc: SiteDocument) => `/print/site-document?site=${siteId}&doc=${doc}`

/** A length of time in months, as the certificate says it: "سنة واحدة", "ثلاث سنوات", "18 شهرًا". */
export function durationText(months: number): string {
  const count = (n: number, one: string, two: string, few: string, many: string) =>
    n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`
  return months % 12 === 0
    ? count(months / 12, 'سنة واحدة', 'سنتين', 'سنوات', 'سنة')
    : count(months, 'شهر واحد', 'شهرين', 'أشهر', 'شهرًا')
}
