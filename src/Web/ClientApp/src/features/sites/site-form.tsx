import { useState } from 'react'
import { siteFields } from './site-fields'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { CreateSiteCommand, EpoxySupply, type SiteDto, UpdateSiteCommand } from '@/web-api-client'
import { sitesApi } from '@/lib/api'
import { today } from '@/lib/format'
import { problemOf } from '@/lib/handle-server-error'
import { useContractors, useEngineers, useRefresh, useSites } from '@/lib/queries'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { OptionSelect } from '@/components/option-select'
import { DateField } from '@/components/ui/date-field'
import { NumberField } from '@/components/ui/number-field'
import { SuggestField } from '@/components/ui/suggest-field'
import { deviceModelNamed } from '@/features/print/site-documents'
import { modelSuggestions, profileOf } from './device-profile'

type Form = {
  contractorId?: string
  engineerId?: string
  name: string
  contractNumber: string
  deviceModel: string
  deviceSerial: string
  installedOn: string
  warrantyMonths: string
  invoiceNumber: string
  electricalCable: string
  breakerAmps: string
  acSupplier: string
  acInvoiceNumber: string
  acInstalledOn: string
  preliminaryEstimate: string
  finalInvoice: string
  acUnits: string
  leadGlass: string
  isDelivered: boolean
  deliveredOn: string
  fundsReceivedOn: string
  epoxySupply: EpoxySupply
  epoxyQuantity: string
  notes: string
}

const fromSite = (s?: SiteDto, contractorId?: string): Form => ({
  contractorId: s?.contractorId ?? contractorId ?? undefined,
  engineerId: s?.engineerId ?? undefined,
  name: s?.name ?? '',
  contractNumber: s?.contractNumber ?? '',
  deviceModel: s?.deviceModel ?? '',
  deviceSerial: s?.deviceSerial ?? '',
  installedOn: s?.installedOn ?? '',
  warrantyMonths: s?.warrantyMonths?.toString() ?? '',
  invoiceNumber: s?.invoiceNumber ?? '',
  electricalCable: s?.electricalCable ?? '',
  breakerAmps: s?.breakerAmps?.toString() ?? '',
  acSupplier: s?.acSupplier ?? '',
  acInvoiceNumber: s?.acInvoiceNumber ?? '',
  acInstalledOn: s?.acInstalledOn ?? '',
  preliminaryEstimate: s?.preliminaryEstimate?.toString() ?? '',
  finalInvoice: s?.finalInvoice?.toString() ?? '',
  acUnits: s?.acUnits ? String(s.acUnits) : '',
  leadGlass: s?.leadGlass ? String(s.leadGlass) : '',
  isDelivered: s?.isDelivered ?? false,
  deliveredOn: s?.deliveredOn ?? '',
  fundsReceivedOn: s?.fundsReceivedOn ?? '',
  epoxySupply: s?.epoxySupply ?? EpoxySupply.None,
  epoxyQuantity: s?.epoxyQuantity?.toString() ?? '',
  notes: s?.notes ?? '',
})

const num = (v: string) => (v.trim() === '' ? undefined : Number(v))
const numValue = (v: string) => num(v) ?? null

/** Add a site, or change one: the facts that come from the contract and the site visits. */
export function SiteForm({
  open,
  onOpenChange,
  site,
  contractorId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  site?: SiteDto
  contractorId?: string
}) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const sheet = useSiteSheet()
  const contractors = useContractors()
  const engineers = useEngineers()
  const [form, setForm] = useState<Form>(() => fromSite(site, contractorId))
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))
  const allSites = useSites().data ?? []
  const typical = deviceModelNamed(form.deviceModel)
  // The installation and the hand-over are one day, given at the hand-over. Sites from before that can hold two.
  const twoDays = !!site?.installedOn && site.installedOn !== site.deliveredOn

  const save = useMutation({
    mutationFn: () => {
      const fields = {
        // What this form does not show (inspection, preparation, certificates, why not handed over) stays as it is.
        ...(site ? siteFields(site) : {}),
        contractorId: form.contractorId,
        engineerId: form.engineerId,
        name: form.name,
        contractNumber: form.contractNumber || undefined,
        deviceModel: form.deviceModel || undefined,
        deviceSerial: form.deviceSerial || undefined,
        installedOn: (twoDays ? form.installedOn : site?.isDelivered && !site.installedOn ? '' : form.isDelivered && form.deliveredOn) || undefined,
        warrantyMonths: num(form.warrantyMonths),
        invoiceNumber: form.invoiceNumber || undefined,
        electricalCable: form.electricalCable || undefined,
        breakerAmps: num(form.breakerAmps),
        acSupplier: form.acSupplier || undefined,
        acInvoiceNumber: form.acInvoiceNumber || undefined,
        acInstalledOn: form.acInstalledOn || undefined,
        preliminaryEstimate: num(form.preliminaryEstimate),
        finalInvoice: num(form.finalInvoice),
        acUnits: num(form.acUnits) ?? 0,
        leadGlass: num(form.leadGlass) ?? 0,
        epoxySupply: form.epoxySupply,
        epoxyQuantity: form.epoxySupply === EpoxySupply.None ? undefined : num(form.epoxyQuantity),
        notes: form.notes || undefined,
        isDelivered: form.isDelivered,
        deliveredOn: (form.isDelivered && form.deliveredOn) || undefined,
        fundsReceivedOn: form.fundsReceivedOn || undefined,
      }
      return site
        ? sitesApi.updateSite(site.id, new UpdateSiteCommand({ ...fields, id: site.id, version: site.version }))
        : sitesApi.createSite(new CreateSiteCommand(fields))
    },
    onSuccess: (saved) => {
      refresh()
      toast.success(t('common.saved'))
      onOpenChange(false)
      if (!site) sheet.open(saved.id)
    },
    onError: (err) => setErrors(problemOf(err)?.errors ?? {}),
  })

  const error = (key: string) =>
    errors[key]?.length ? <FieldError>{errors[key].join(' ')}</FieldError> : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{site ? t('sites.edit') : t('sites.new')}</DialogTitle>
        </DialogHeader>
        <form
          id='site-form'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FieldGroup className='gap-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor='name'>{t('sites.site')}</FieldLabel>
                <Input id='name' required value={form.name} onChange={(e) => set('name', e.target.value)} />
                {error('name')}
              </Field>
              <Field>
                <FieldLabel htmlFor='contractNumber'>{t('sites.contractNumber')}</FieldLabel>
                <Input id='contractNumber' dir='ltr' className='rtl:text-right' value={form.contractNumber} onChange={(e) => set('contractNumber', e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor='contractorId'>{t('sites.contractor')}</FieldLabel>
                <OptionSelect
                  id='contractorId'
                  value={form.contractorId}
                  onChange={(v) => set('contractorId', v)}
                  placeholder={t('common.choose')}
                  options={(contractors.data ?? []).filter((c) => c.isActive || c.id === form.contractorId).map((c) => ({ value: c.id, label: c.name }))}
                />
                {error('contractorId')}
              </Field>
              <Field>
                <FieldLabel htmlFor='engineerId'>{t('sites.engineer')}</FieldLabel>
                <OptionSelect
                  id='engineerId'
                  value={form.engineerId}
                  onChange={(v) => set('engineerId', v)}
                  allLabel={t('common.none')}
                  options={(engineers.data ?? []).filter((e) => e.isActive || e.id === form.engineerId).map((e) => ({ value: e.id, label: e.name }))}
                />
              </Field>
            </div>

            <FieldSeparator>{t('sites.device')}</FieldSeparator>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field className='sm:col-span-2'>
                <FieldLabel htmlFor='deviceModel'>{t('sites.deviceModel')}</FieldLabel>
                <SuggestField
                  id='deviceModel'
                  dir='ltr'
                  className='rtl:text-right'
                  value={form.deviceModel}
                  onValueChange={(v) => {
                    // Specs still empty take what this model usually needs.
                    const profile = profileOf(v, allSites, site?.id)
                    setForm((f) => ({
                      ...f,
                      deviceModel: v,
                      electricalCable: f.electricalCable || profile?.electricalCable || '',
                      breakerAmps: f.breakerAmps || profile?.breakerAmps?.toString() || '',
                      warrantyMonths: f.warrantyMonths || profile?.warrantyMonths?.toString() || '',
                    }))
                  }}
                  suggestions={modelSuggestions(allSites)}
                />
                <FieldDescription>{t('sites.deviceModelHint')}</FieldDescription>
                {error('deviceModel')}
              </Field>
              <Field>
                <FieldLabel htmlFor='deviceSerial'>{t('sites.deviceSerial')}</FieldLabel>
                <Input id='deviceSerial' dir='ltr' className='rtl:text-right' value={form.deviceSerial} onChange={(e) => set('deviceSerial', e.target.value)} />
                {error('deviceSerial')}
              </Field>
              {twoDays && (
                <Field>
                  <FieldLabel id='installedOn-label'>{t('sites.installedOn')}</FieldLabel>
                  <DateField aria-labelledby='installedOn-label' max={today()} value={form.installedOn || null} onValueChange={(v) => set('installedOn', v ?? '')} />
                  {error('installedOn')}
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor='warrantyMonths'>{t('sites.warrantyMonths')}</FieldLabel>
                <NumberField id='warrantyMonths' min={1} max={240} step={1} value={numValue(form.warrantyMonths)} onValueChange={(v) => set('warrantyMonths', v == null ? '' : String(v))} />
                {error('warrantyMonths')}
              </Field>
              <Field>
                <FieldLabel htmlFor='electricalCable'>{t('sites.electricalCable')}</FieldLabel>
                <Input
                  id='electricalCable'
                  dir='ltr'
                  className='rtl:text-right'
                  placeholder={typical?.cable}
                  value={form.electricalCable}
                  onChange={(e) => set('electricalCable', e.target.value)}
                />
                {error('electricalCable')}
              </Field>
              <Field>
                <FieldLabel htmlFor='breakerAmps'>{t('sites.breakerAmps')}</FieldLabel>
                <NumberField
                  id='breakerAmps'
                  min={1}
                  max={5000}
                  step={1}
                  placeholder={typical?.breakerAmps.toString()}
                  value={numValue(form.breakerAmps)}
                  onValueChange={(v) => set('breakerAmps', v == null ? '' : String(v))}
                />
                {error('breakerAmps')}
              </Field>
              <FieldDescription className='sm:col-span-2'>{t('sites.electricalHint')}</FieldDescription>
            </div>

            <FieldSeparator>{t('sites.amounts')}</FieldSeparator>
            <Field>
              <FieldLabel htmlFor='preliminaryEstimate'>{t('money.preliminaryEstimate')}</FieldLabel>
              <NumberField id='preliminaryEstimate' min={0} step={0.01} value={numValue(form.preliminaryEstimate)} onValueChange={(v) => set('preliminaryEstimate', v == null ? '' : String(v))} />
              <FieldDescription>{t('sites.preliminaryEstimateHint')}</FieldDescription>
              {error('preliminaryEstimate')}
            </Field>
            <Field>
              <FieldLabel htmlFor='invoiceNumber'>{t('sites.invoiceNumber')}</FieldLabel>
              <Input id='invoiceNumber' dir='ltr' className='rtl:text-right' value={form.invoiceNumber} onChange={(e) => set('invoiceNumber', e.target.value)} />
              {error('invoiceNumber')}
            </Field>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor='finalInvoice'>{t('money.finalInvoice')}</FieldLabel>
                <NumberField id='finalInvoice' min={0} step={0.01} value={numValue(form.finalInvoice)} onValueChange={(v) => set('finalInvoice', v == null ? '' : String(v))} />
                <FieldDescription>{t('sites.finalInvoiceHint')}</FieldDescription>
                {error('finalInvoice')}
              </Field>
              <Field>
                <FieldLabel htmlFor='leadGlass'>{t('money.leadGlass')}</FieldLabel>
                <NumberField id='leadGlass' min={0} step={0.01} value={numValue(form.leadGlass)} onValueChange={(v) => set('leadGlass', v == null ? '' : String(v))} />
              </Field>
            </div>

            <Label className='flex items-start justify-between gap-3 rounded-xl border p-3'>
              <span className='space-y-1'>
                <span className='block'>{t('sites.delivered')}</span>
                <span className='block text-xs font-normal text-muted-foreground'>{t('sites.deliveredHint')}</span>
              </span>
              <ToggleSwitch checked={form.isDelivered} onCheckedChange={(v) => setForm((f) => ({ ...f, isDelivered: v, deliveredOn: v ? f.deliveredOn || (site?.isDelivered ? '' : today()) : '' }))} />
            </Label>
            {form.isDelivered && (
              <Field>
                <FieldLabel id='deliveredOn-label'>{t(twoDays ? 'sites.deliveredOn' : 'sites.installedOn')}</FieldLabel>
                <DateField aria-labelledby='deliveredOn-label' className='w-48' max={today()} value={form.deliveredOn || null} onValueChange={(v) => set('deliveredOn', v ?? '')} />
                <FieldDescription>{t('flow.handover.onHint')}</FieldDescription>
                {error('deliveredOn')}
              </Field>
            )}

            <Field>
              <FieldLabel id='fundsReceivedOn-label'>{t('sites.fundsReceivedOn')}</FieldLabel>
              <DateField
                aria-labelledby='fundsReceivedOn-label'
                className='w-48'
                max={today()}
                value={form.fundsReceivedOn || null}
                onValueChange={(v) => set('fundsReceivedOn', v ?? '')}
              />
              <FieldDescription>{t('sites.fundsReceivedHint')}</FieldDescription>
              {error('fundsReceivedOn')}
            </Field>

            <FieldSeparator>{t('sites.ac')}</FieldSeparator>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor='acSupplier'>{t('sites.acSupplier')}</FieldLabel>
                <Input id='acSupplier' value={form.acSupplier} onChange={(e) => set('acSupplier', e.target.value)} />
                {error('acSupplier')}
              </Field>
              <Field>
                <FieldLabel htmlFor='acInvoiceNumber'>{t('sites.invoiceNumber')}</FieldLabel>
                <Input id='acInvoiceNumber' dir='ltr' className='rtl:text-right' value={form.acInvoiceNumber} onChange={(e) => set('acInvoiceNumber', e.target.value)} />
                {error('acInvoiceNumber')}
              </Field>
              <Field>
                <FieldLabel htmlFor='acUnits'>{t('sites.acInvoice')}</FieldLabel>
                <NumberField id='acUnits' min={0} step={0.01} value={numValue(form.acUnits)} onValueChange={(v) => set('acUnits', v == null ? '' : String(v))} />
                {error('acUnits')}
              </Field>
              <Field>
                <FieldLabel id='acInstalledOn-label'>{t('sites.acInstalledOn')}</FieldLabel>
                <DateField aria-labelledby='acInstalledOn-label' max={today()} value={form.acInstalledOn || null} onValueChange={(v) => set('acInstalledOn', v ?? '')} />
                {error('acInstalledOn')}
              </Field>
              <FieldDescription className='sm:col-span-2'>{t('sites.acHint')}</FieldDescription>
            </div>

            <FieldSeparator>{t('nav.epoxy')}</FieldSeparator>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor='epoxySupply'>{t('epoxy.supply')}</FieldLabel>
                <OptionSelect
                  id='epoxySupply'
                  value={form.epoxySupply}
                  onChange={(v) => set('epoxySupply', (v as EpoxySupply) ?? EpoxySupply.None)}
                  options={Object.values(EpoxySupply).map((s) => ({ value: s, label: t(`epoxySupply.${s}`) }))}
                />
              </Field>
              {form.epoxySupply !== EpoxySupply.None && (
                <Field>
                  <FieldLabel htmlFor='epoxyQuantity'>{t('epoxy.quantity')}</FieldLabel>
                  <NumberField id='epoxyQuantity' min={0} step={0.001} value={numValue(form.epoxyQuantity)} onValueChange={(v) => set('epoxyQuantity', v == null ? '' : String(v))} />
                  {error('epoxyQuantity')}
                </Field>
              )}
            </div>

            <Field>
              <FieldLabel htmlFor='notes'>{t('sites.notes')}</FieldLabel>
              <Textarea id='notes' rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' form='site-form' disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
