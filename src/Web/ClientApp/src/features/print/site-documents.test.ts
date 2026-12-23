import { describe, expect, it } from 'vitest'
import { EpoxySupply, type SiteDto } from '@/web-api-client'
import { certificateWording, deviceModelNamed, durationText, missingFor, roomText } from './site-documents'

const site = (over: Partial<SiteDto>) => ({ name: 'موقع', epoxySupply: EpoxySupply.None, ...over }) as SiteDto

describe('durationText', () => {
  it.each([
    [1, 'شهر واحد'],
    [2, 'شهرين'],
    [6, '6 أشهر'],
    [18, '18 شهرًا'],
    [12, 'سنة واحدة'],
    [24, 'سنتين'],
    [36, '3 سنوات'],
    [132, '11 سنة'],
  ])('%i months', (months, text) => expect(durationText(months)).toBe(text))
})

describe('missingFor', () => {
  it('needs epoxy that we supply for the store issue', () => {
    expect(missingFor('store-issue', site({}))).toEqual(['epoxy'])
    expect(missingFor('store-issue', site({ epoxySupply: EpoxySupply.OnUs, epoxyQuantity: 0 }))).toEqual(['epoxy'])
    expect(missingFor('store-issue', site({ epoxySupply: EpoxySupply.OnUs, epoxyQuantity: 2 }))).toEqual([])
  })

  it('needs the model and the figures entered for the site for the electrical letter', () => {
    expect(missingFor('electrical', site({}))).toEqual(['deviceModel', 'electricalCable', 'breakerAmps'])
    expect(missingFor('electrical', site({ deviceModel: 'Other', electricalCable: '3x95+1x50', breakerAmps: 300 }))).toEqual([])
    expect(deviceModelNamed(' aquilion  lightning ')?.breakerAmps).toBe(150)
  })

  it('prints the certificates blank at any time, in the wording of the contract', () => {
    expect(missingFor('cor', site({}))).toEqual([])
    expect(certificateWording('CAIRO/N/UPA/CANON/RAD/2021/53')).toBe('upa')
    expect(certificateWording('CAIRO/N/UP-MS-MT/CANON/RAD/2020/91')).toBe('goe')
    expect(certificateWording(undefined)).toBe('goe')
  })

  it('lists everything the warranty certificate still needs', () => {
    expect(missingFor('warranty', site({ deviceModel: 'AQUILION PRIME' }))).toEqual(['deviceSerial', 'handover', 'warrantyMonths'])
    // Handed over before the app kept the day: it counts from the installation.
    expect(missingFor('warranty', site({ deviceModel: 'X', deviceSerial: 'A1', isDelivered: true, warrantyMonths: 24 }))).toEqual(['installedOn'])
    expect(
      missingFor('warranty', site({ deviceModel: 'AQUILION PRIME', deviceSerial: 'A1', warrantyFrom: '2026-05-01', warrantyMonths: 24 })),
    ).toEqual([])
  })
})

describe('roomText', () => {
  it('names the room from the model and the site it is in', () => {
    expect(roomText(site({ deviceModel: 'Aquilion Lightning', name: 'مستشفى فاقوس العام' }))).toBe(
      'غرفة الأشعة المقطعية بمستشفى فاقوس العام'
    )
    expect(roomText(site({ deviceModel: 'VANTAGE ORIAN', name: 'المستشفى الجامعي' }))).toBe('غرفة الرنين المغناطيسي بالمستشفى الجامعي')
  })

  it('falls back to the model, then to the device', () => {
    expect(roomText(site({ deviceModel: 'Radrex-i' }))).toBe('غرفة جهاز Radrex-i بموقع')
    expect(roomText(site({}))).toBe('غرفة الجهاز بموقع')
  })
})
