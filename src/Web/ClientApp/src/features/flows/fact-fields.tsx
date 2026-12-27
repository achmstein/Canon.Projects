import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { AcCheck, EpoxySupply, FoundCheck } from '@/web-api-client'
import { today } from '@/lib/format'
import { useContractors, useSites } from '@/lib/queries'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { CheckCard, CheckDate } from '@/components/ui/check-date'
import { ChoiceCards } from '@/components/ui/choice-cards'
import { DateField } from '@/components/ui/date-field'
import { NumberField } from '@/components/ui/number-field'
import { PickChips } from '@/components/ui/pick-chips'
import { SuggestField } from '@/components/ui/suggest-field'
import { Textarea } from '@/components/ui/textarea'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import { OptionSelect } from '@/components/option-select'
import { deviceModelNamed, deviceModels } from '@/features/print/site-documents'
import { type FactKey, optionalFacts, thirdParty } from '@/features/sites/journey'
import { factLabel } from './facts'
import { type SiteFieldValues } from '@/features/sites/site-fields'

type Values = SiteFieldValues
type Set = (patch: Partial<Values>) => void

/** Which contractor does the work. */
function ContractorInput({ id, value, onChange }: { id: string; value?: string; onChange: (value: string | undefined) => void }) {
  const { t } = useTranslation()
  const contractors = useContractors().data ?? []
  return (
    <OptionSelect
      id={id}
      className='h-11 w-full'
      value={value}
      onChange={onChange}
      placeholder={t('common.choose')}
      options={contractors.filter((c) => c.isActive || c.id === value).map((c) => ({ value: c.id, label: c.name }))}
    />
  )
}

/** The contract number: one already used, or a new one. */
function ContractInput({ id, value, onChange }: { id: string; value?: string; onChange: (value: string | undefined) => void }) {
  const sites = useSites().data ?? []
  const used = [...new Set(sites.map((s) => s.contractNumber).filter(Boolean))].sort()
  return <SuggestField id={id} {...ltr} value={value ?? ''} onValueChange={(v) => onChange(v || undefined)} suggestions={used} />
}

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
  const label = (
    <FieldLabel htmlFor={id} id={`${id}-label`}>
      {t(factLabel[fact])}
      {optionalFacts.includes(fact) && <span className='font-normal text-muted-foreground'> ({t('cheque.optional')})</span>}
    </FieldLabel>
  )
  const text = (key: keyof Values, props: object = {}) => (
    <Input id={id} autoComplete='off' value={(values[key] as string | undefined) ?? ''} onChange={(e) => set({ [key]: e.target.value || undefined })} {...props} />
  )
  const number = (key: keyof Values, props: { min?: number; max?: number; step?: number; placeholder?: string } = {}) => (
    // A value of these two that is not known is kept as 0: shown empty.
    <NumberField id={id} value={(key === 'acUnits' || key === 'leadGlass' ? values[key] || null : (values[key] as number | undefined)) ?? null} onValueChange={(v) => set({ [key]: v ?? undefined })} {...props} />
  )
  const day = (key: keyof Values) => (
    <DateField aria-labelledby={`${id}-label`} max={today()} value={(values[key] as string | undefined) ?? null} onValueChange={(v) => set({ [key]: v ?? undefined })} />
  )
  const found = (key: 'powerCable' | 'earthingCable' | 'storage' | 'structuralChanges', missingHint?: string) => (
    <ChoiceCards
      aria-labelledby={`${id}-label`}
      value={values[key] && values[key] !== FoundCheck.NotChecked ? values[key] : null}
      className='grid-cols-2'
      onValueChange={(v) => set({ [key]: v })}
      choices={[
        { value: FoundCheck.Found, label: t('foundCheck.Found') },
        { value: FoundCheck.NotFound, label: t('foundCheck.NotFound'), hint: missingHint },
      ]}
    />
  )
  const typical = deviceModelNamed(values.deviceModel)

  switch (fact) {
    case 'contractNumber':
      return (
        <Field>
          {label}
          <ContractInput id={id} value={values.contractNumber} onChange={(v) => set({ contractNumber: v })} />
          <FieldDescription>{t('sites.contractNumberHint')}</FieldDescription>
        </Field>
      )
    case 'contractor':
      return (
        <Field>
          {label}
          <ContractorInput id={id} value={values.contractorId} onChange={(v) => set({ contractorId: v })} />
        </Field>
      )
    case 'estimateNumber':
      return <Field>{label}{text('estimateNumber', ltr)}</Field>
    case 'estimateSubmittedOn':
      return <Field>{label}{day('estimateSubmittedOn')}</Field>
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
      return (
        <Field>
          <FieldLabel htmlFor={id}>
            {t(factLabel[fact])} <span className='font-normal text-muted-foreground'>({t('cheque.optional')})</span>
          </FieldLabel>
          {text('invoiceNumber', ltr)}
        </Field>
      )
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
    case 'earthingCable':
      return (
        <Field>
          <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
          {found('earthingCable', t('inspection.missingHint'))}
        </Field>
      )
    case 'powerCable':
      return (
        <>
          <Field>
            <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
            {found('powerCable', t('inspection.missingHint'))}
          </Field>
          {values.powerCable === FoundCheck.Found && (
            <Field>
              <FieldLabel htmlFor={id}>{t('inspection.cableNotes')}</FieldLabel>
              <Input
                id={id}
                autoComplete='off'
                maxLength={300}
                placeholder={t('inspection.cableNotesExample')}
                value={values.cableNotes ?? ''}
                onChange={(e) => set({ cableNotes: e.target.value || undefined })}
              />
            </Field>
          )}
        </>
      )
    case 'storage':
      return (
        <>
          <Field>
            <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
            {found('storage')}
          </Field>
          {values.storage === FoundCheck.Found && (
            <Field>
              <FieldLabel id='storage-on-label'>{t('inspection.storageOn')}</FieldLabel>
              <SegmentedControl
                aria-labelledby='storage-on-label'
                value={values.storageOn === undefined ? 'later' : 'day'}
                onValueChange={(v) => set({ storageOn: v === 'day' ? (values.storageOn ?? values.inspectedOn ?? today()) : undefined })}
                className='h-11 w-full'
              >
                <SegmentedControlItem value='later' className='flex-1'>
                  {t('inspection.storageLater')}
                </SegmentedControlItem>
                <SegmentedControlItem value='day' className='flex-1'>
                  {t('inspection.storageDay')}
                </SegmentedControlItem>
              </SegmentedControl>
              {/* Clearing the day while typing keeps it asked for: only "later" takes it off. */}
              {values.storageOn !== undefined && (
                <DateField aria-labelledby='storage-on-label' value={values.storageOn || null} onValueChange={(v) => set({ storageOn: v ?? '' })} />
              )}
            </Field>
          )}
        </>
      )
    case 'structuralChanges':
      return (
        <Field>
          <FieldLabel id={`${id}-label`}>{t(factLabel[fact])}</FieldLabel>
          {found('structuralChanges')}
        </Field>
      )
    case 'preliminaryDrawing':
    case 'executiveDrawing':
      return <CheckCard label={t(factLabel[fact])} checked={!!values[fact]} onCheckedChange={(v) => set({ [fact]: v })} />
    case 'thirdParty':
      return (
        <>
          <Field>
            <FieldLabel id={`${id}-label`}>{t('preparation.thirdPartyPick')}</FieldLabel>
            <PickChips
              aria-labelledby={`${id}-label`}
              picked={thirdParty.filter((p) => values[p.needs]).map((p) => p.name)}
              onPickedChange={(name, on) => {
                const p = thirdParty.find((x) => x.name === name)!
                set({ [p.needs]: on, ...(on ? {} : { [p.done]: undefined }) })
              }}
              choices={thirdParty.map((p) => ({ value: p.name, label: <bdi>{p.name}</bdi> }))}
            />
            <FieldDescription>{t('preparation.thirdPartyHint')}</FieldDescription>
          </Field>
          {thirdParty
            .filter((p) => values[p.needs])
            .map((p) => (
              <CheckDate key={p.name} label={t('preparation.supplied', { name: p.name })} value={values[p.done] ?? null} onValueChange={(v) => set({ [p.done]: v ?? undefined })} />
            ))}
        </>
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
    case 'radiologyApprovedOn':
    case 'hospitalApprovedOn':
      return <CheckDate label={`${t(factLabel[fact])} (${t('drawings.either')})`} value={values[fact] ?? null} onValueChange={(v) => set({ [fact]: v ?? undefined })} />
    case 'siteReceivedOn':
    case 'worksStartedOn':
    case 'epoxyDoneOn':
    case 'leadGlassDoneOn':
    case 'deskDoneOn':
    case 'acInstalledOn':
    case 'electricityDoneOn':
    case 'deviceEnteredOn':
    case 'keysReceivedOn':
    case 'earthingCertificateOn':
    case 'siteFinishedOn':
      return <CheckDate label={t(fact === 'acInstalledOn' ? 'preparation.ac' : factLabel[fact])} value={values[fact] ?? null} onValueChange={(v) => set({ [fact]: v ?? undefined })} />
    case 'trainingCertificateOn':
    case 'leakageCertificateOn':
      return <CheckDate label={`${t(factLabel[fact])} (${t('cheque.optional')})`} value={values[fact] ?? null} onValueChange={(v) => set({ [fact]: v ?? undefined })} />
    case 'deskNotes':
      return <Field>{label}{text('deskNotes', { maxLength: 300 })}</Field>
    case 'leadGlass':
      return <Field>{label}{number('leadGlass', { min: 0, step: 0.01 })}</Field>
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
