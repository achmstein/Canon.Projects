import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { AcCheck, CableCheck, EpoxySupply } from '@/web-api-client'
import { today } from '@/lib/format'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { CheckDate } from '@/components/ui/check-date'
import { ChoiceCards } from '@/components/ui/choice-cards'
import { DateField } from '@/components/ui/date-field'
import { NumberField } from '@/components/ui/number-field'
import { SuggestField } from '@/components/ui/suggest-field'
import { Textarea } from '@/components/ui/textarea'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import { deviceModelNamed, deviceModels } from '@/features/print/site-documents'
import { type FactKey } from '@/features/sites/journey'
import { factLabel } from './facts'
import { type SiteFieldValues } from '@/features/sites/site-fields'

type Values = SiteFieldValues
type Set = (patch: Partial<Values>) => void

const ltr = { dir: 'ltr' as const, className: 'rtl:text-right' }

/** One fact's input, with its label and, where it helps, a hint. */
export function FactInput({
  fact,
  values,
  set,
  models,
  modelNote,
}: {
  fact: FactKey
  values: Values
  set: Set
  /** The models to suggest, most used first. */
  models?: string[]
  /** Under the model: what choosing it filled in. */
  modelNote?: string
}) {
  const { t } = useTranslation()
  const id = `fact-${fact}`
  const label = <FieldLabel htmlFor={id} id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
  const text = (key: keyof Values, props: object = {}) => (
    <Input id={id} autoComplete='off' value={(values[key] as string | undefined) ?? ''} onChange={(e) => set({ [key]: e.target.value || undefined })} {...props} />
  )
  const number = (key: keyof Values, props: { min?: number; max?: number; step?: number; placeholder?: string } = {}) => (
    <NumberField id={id} value={(values[key] as number | undefined) ?? null} onValueChange={(v) => set({ [key]: v ?? undefined })} {...props} />
  )
  const day = (key: keyof Values) => (
    <DateField aria-labelledby={`${id}-label`} max={today()} value={(values[key] as string | undefined) ?? null} onValueChange={(v) => set({ [key]: v ?? undefined })} />
  )
  const typical = deviceModelNamed(values.deviceModel)

  switch (fact) {
    case 'contractNumber':
      return <Field>{label}{text('contractNumber', ltr)}</Field>
    case 'preliminaryEstimate':
      return (
        <Field>
          {label}
          {number('preliminaryEstimate', { min: 0, step: 0.01 })}
          <FieldDescription>{t('sites.preliminaryEstimateHint')}</FieldDescription>
        </Field>
      )
    case 'finalInvoice':
      return (
        <Field>
          {label}
          {number('finalInvoice', { min: 0, step: 0.01 })}
          <FieldDescription>{t('sites.finalInvoiceHint')}</FieldDescription>
        </Field>
      )
    case 'invoiceNumber':
      return <Field>{label}{text('invoiceNumber', ltr)}</Field>
    case 'epoxy':
      return (
        <>
          <Field>
            <FieldLabel>{t('epoxy.supply')}</FieldLabel>
            <SegmentedControl
              aria-label={t('epoxy.supply')}
              value={values.epoxySupply ?? EpoxySupply.None}
              onValueChange={(v) => set({ epoxySupply: v as EpoxySupply, ...(v === EpoxySupply.None ? { epoxyQuantity: undefined } : {}) })}
              className='h-11 w-full'
            >
              {Object.values(EpoxySupply).map((s) => (
                <SegmentedControlItem key={s} value={s} className='flex-1'>
                  {t(`epoxySupply.${s}`)}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </Field>
          {values.epoxySupply && values.epoxySupply !== EpoxySupply.None && (
            <Field>
              <FieldLabel htmlFor={id}>{t('epoxy.quantity')}</FieldLabel>
              {number('epoxyQuantity', { min: 0, step: 0.001 })}
            </Field>
          )}
        </>
      )
    case 'deviceModel':
      return (
        <Field>
          {label}
          <SuggestField id={id} {...ltr} value={values.deviceModel ?? ''} onValueChange={(v) => set({ deviceModel: v || undefined })} suggestions={models ?? deviceModels.map((m) => m.model)} />
          {modelNote ? (
            <FieldDescription className='flex items-start gap-1.5 text-primary'>
              <Sparkles className='mt-0.5 size-3.5 shrink-0' />
              {modelNote}
            </FieldDescription>
          ) : (
            <FieldDescription>{t('sites.deviceModelHint')}</FieldDescription>
          )}
        </Field>
      )
    case 'deviceSerial':
      return <Field>{label}{text('deviceSerial', ltr)}</Field>
    case 'electricalCable':
      return (
        <Field>
          {label}
          {text('electricalCable', { ...ltr, placeholder: typical?.cable })}
          <FieldDescription>{t('sites.electricalHint')}</FieldDescription>
        </Field>
      )
    case 'breakerAmps':
      return <Field>{label}{number('breakerAmps', { min: 1, max: 5000, step: 1, placeholder: typical?.breakerAmps.toString() })}</Field>
    case 'installedOn':
      return <Field>{label}{day('installedOn')}</Field>
    case 'inspectedOn':
      return <Field>{label}{day('inspectedOn')}</Field>
    case 'powerCable':
    case 'earthCable':
      return (
        <Field>
          <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
          <ChoiceCards
            aria-labelledby={`${id}-label`}
            value={values[fact] && values[fact] !== CableCheck.NotChecked ? values[fact] : null}
            onValueChange={(v) => set({ [fact]: v })}
            choices={[
              { value: CableCheck.Accepted, label: t('cableCheck.Accepted') },
              { value: CableCheck.Missing, label: t('cableCheck.Missing'), hint: t('inspection.missingHint') },
            ]}
          />
        </Field>
      )
    case 'acCondition':
      return (
        <Field>
          <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
          <ChoiceCards
            aria-labelledby={`${id}-label`}
            value={values.acCondition && values.acCondition !== AcCheck.NotChecked ? values.acCondition : null}
            onValueChange={(v) => set({ acCondition: v })}
            choices={[
              { value: AcCheck.Accepted, label: t('acCheck.Accepted') },
              { value: AcCheck.Rejected, label: t('acCheck.Rejected'), hint: t('inspection.rejectedHint') },
            ]}
          />
        </Field>
      )
    case 'inspectionNotes':
      return (
        <Field>
          <FieldLabel htmlFor={id}>{t(values.acCondition === AcCheck.Rejected ? 'inspection.reason' : 'inspection.notes')}</FieldLabel>
          <Textarea
            id={id}
            rows={3}
            maxLength={1000}
            placeholder={t('inspection.notesExample')}
            value={values.inspectionNotes ?? ''}
            onChange={(e) => set({ inspectionNotes: e.target.value || undefined })}
          />
        </Field>
      )
    case 'epoxyDoneOn':
    case 'leadGlassDoneOn':
    case 'acInstalledOn':
    case 'deviceEnteredOn':
    case 'keysReceivedOn':
      return <CheckDate label={t(fact === 'acInstalledOn' ? 'preparation.ac' : factLabel[fact])} value={values[fact] ?? null} onValueChange={(v) => set({ [fact]: v ?? undefined })} />
    case 'earthingCertificateOn':
    case 'leakageCertificateOn':
      return (
        <Field>
          {label}
          {day(fact)}
          <FieldDescription>{t('flow.facts.receivedOn')}</FieldDescription>
        </Field>
      )
    case 'warrantyMonths':
      return <Field>{label}{number('warrantyMonths', { min: 1, max: 240, step: 1 })}</Field>
    case 'acSupplier':
      return (
        <Field>
          {label}
          {text('acSupplier')}
          <FieldDescription>{t('sites.acHint')}</FieldDescription>
        </Field>
      )
    case 'acUnits':
      return <Field>{label}{number('acUnits', { min: 0, step: 0.01 })}</Field>
    case 'acInvoiceNumber':
      return <Field>{label}{text('acInvoiceNumber', ltr)}</Field>
  }
}
