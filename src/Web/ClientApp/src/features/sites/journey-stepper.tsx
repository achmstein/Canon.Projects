import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, Check, ChevronDown } from 'lucide-react'
import { AcCheck, EpoxySupply, FoundCheck, PaymentStatus, PaymentTrack, type SiteDto, StageBlocker } from '@/web-api-client'
import { date, money, quantity } from '@/lib/format'
import { cn } from '@/lib/utils'
import { factLabel } from '@/features/flows/facts'
import { useFlow } from '@/features/flows/flow-store'
import { durationText } from '@/features/print/site-documents'
import { acChequesOf, chequeShare, chequesOf, type FactKey, isSkipped, type JourneyStep, journeyOf, missingCount, shownSteps, thirdParty } from './journey'
import { LetterPrompt } from './letter-prompt'
import { StepFacts, StepProgress } from './step-facts'

/** Facts that read left to right in either language: codes and numbers. */
const ltrFacts: FactKey[] = ['contractNumber', 'invoiceNumber', 'deviceModel', 'deviceSerial', 'electricalCable', 'acInvoiceNumber', 'estimateNumber']

/** A fact as the site shows it, or nothing when it is not entered. */
function factValue(site: SiteDto, key: FactKey, t: (k: string) => string): string | undefined {
  switch (key) {
    case 'preliminaryEstimate':
    case 'finalInvoice':
      return site[key] != null ? money(site[key]) : undefined
    case 'acUnits':
    case 'leadGlass':
      return site[key] ? money(site[key]) : undefined
    case 'installedOn':
    case 'acInstalledOn':
    case 'keysReceivedOn':
    case 'inspectedOn':
    case 'radiologyApprovedOn':
    case 'hospitalApprovedOn':
    case 'siteReceivedOn':
    case 'estimateSubmittedOn':
    case 'worksStartedOn':
    case 'siteFinishedOn':
    case 'epoxyDoneOn':
    case 'leadGlassDoneOn':
    case 'deskDoneOn':
    case 'deviceEnteredOn':
    case 'earthingCertificateOn':
    case 'leakageCertificateOn':
    case 'trainingCertificateOn':
    case 'electricityDoneOn':
      return site[key] ? date(site[key]) : undefined
    case 'powerCable':
    case 'earthingCable':
    case 'storage':
    case 'structuralChanges': {
      if (site[key] === FoundCheck.NotChecked) return undefined
      const more = key === 'storage' && site.storage === FoundCheck.Found ? (site.storageOn ? date(site.storageOn) : t('inspection.storageLater')) : undefined
      return [t(`foundCheck.${site[key]}`), more].filter(Boolean).join(' · ')
    }
    case 'preliminaryDrawing':
    case 'executiveDrawing':
      return site[key] ? t('drawings.ready') : undefined
    case 'contractor':
      return site.contractorName || undefined
    case 'thirdParty': {
      const needed = thirdParty.filter((p) => site[p.needs])
      return needed.length ? needed.map((p) => (site[p.done] ? `${p.name} ✓` : p.name)).join(' · ') : undefined
    }
    case 'acCondition':
      return site.acCondition === AcCheck.NotChecked ? undefined : t(`acCheck.${site.acCondition}`)
    case 'warrantyMonths':
      return site.warrantyMonths ? durationText(site.warrantyMonths) : undefined
    case 'breakerAmps':
      return site.breakerAmps ? `${site.breakerAmps} A` : undefined
    case 'epoxy':
      return site.epoxySupply === EpoxySupply.None
        ? undefined
        : `${t(`epoxySupply.${site.epoxySupply}`)}${site.epoxyQuantity != null ? ` · ${quantity(site.epoxyQuantity)}` : ''}`
    default:
      return site[key] || undefined
  }
}

/** The day a finished step was done, where the site holds one. */
function doneOn(step: JourneyStep, site: SiteDto): string | undefined {
  const days: Partial<Record<JourneyStep['key'], string | undefined>> = {
    inspection: site.inspectedOn,
    drawings: site.siteReceivedOn,
    contract: site.estimateSubmittedOn,
    preparation: site.preparedOn,
    entry: site.deviceEnteredOn,
    installation: site.installedOn,
    handover: site.deliveredOn,
    dues: site.fundsReceivedOn,
  }
  return step.state === 'done' && days[step.key] ? date(days[step.key]) : undefined
}

/** The cheques of a step that are due or awaited; a tap shows them with the site's money, where the rest are. */
function StepCheques({ step, site }: { step: JourneyStep; site: SiteDto }) {
  const { t } = useTranslation()
  const setTab = useFlow((s) => s.setSiteTab)
  const cheques = [
    ...site.payments.filter((p) => chequesOf[step.key]?.includes(p.stage)).map((p) => ({ p, ac: false })),
    ...(site.acSupplier ? site.acPayments.filter((p) => acChequesOf[step.key] === p.stage).map((p) => ({ p, ac: true })) : []),
  ]
  const open = cheques.filter(({ p }) => p.status === PaymentStatus.Requested || (p.status === PaymentStatus.NotRequested && p.blocker === StageBlocker.None))
  if (open.length === 0) return null
  return (
    <div className='mt-1.5 flex flex-wrap gap-1.5'>
      {open.map(({ p, ac }) => {
        const state = p.status === PaymentStatus.Requested ? 'requested' : 'due'
        return (
          <button
            key={`${ac}${p.stage}`}
            type='button'
            onClick={() => setTab('money')}
            className='inline-flex min-h-7 items-center gap-1.5 rounded-full bg-warning/15 px-2.5 text-xs text-warning-foreground transition-colors hover:bg-warning/25'
          >
            <Banknote aria-hidden className='size-3.5' />
            {t(`journey.cheque.${state}`, { stage: chequeShare(ac ? PaymentTrack.AirConditioning : PaymentTrack.Contractor, p.stage) })}
            {ac && ` · ${t('journey.sections.ac')}`}
          </button>
        )
      })}
    </div>
  )
}

/** What a step asked in one go still needs, by name: the button above the list asks for it. */
function StillNeeded({ facts }: { facts: FactKey[] }) {
  const { t } = useTranslation()
  return (
    <div className='rounded-2xl border border-dashed px-4 py-3'>
      <p className='text-xs text-muted-foreground'>{t('journey.needs')}</p>
      <ul className='mt-2 flex flex-wrap gap-1.5'>
        {facts.map((f) => (
          <li key={f} className='rounded-full bg-muted px-2.5 py-1 text-xs'>
            {t(factLabel[f])}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The site's road: Inspection → Drawings → Contractor and estimate → Preparation → Entry of the device → Installation → Hand-over → Contract dues,
 * and the cheques each one opens. The current step is open; one that is done is a line that opens
 * to be looked at or put right; one to come is only its name.
 */
export function JourneyStepper({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const steps = journeyOf(site).filter((s) => shownSteps.includes(s.key))
  const current = steps.find((s) => s.state === 'current')?.key
  // A finished step the user opened, besides the current one.
  const [open, setOpen] = useState<string>()

  return (
    <ol>
      {steps.map((step, i) => {
        const last = i === steps.length - 1
        const done = step.state === 'done'
        const canExpand = done && step.facts.length > 0
        const expanded = step.key === current || (canExpand && open === step.key)
        // The inspection is asked in one go; the rest is ticked off here.
        const asked = step.key === current && step.key === 'inspection'
        const has = step.facts.filter((f) => factValue(site, f, t))
        const recorded = has.filter((f) => !step.missing.includes(f)).length
        const facts = asked ? has : step.facts
        const heading = (
          <>
            <span className={cn('min-w-0 flex-1', step.key === current ? 'text-base font-semibold' : 'text-sm', step.state === 'later' ? 'text-muted-foreground' : 'font-medium')}>{t(`journey.${step.key}.title`)}</span>
            {/* One short fact: what it lacks, else the day it was done. */}
            {done && step.missing.length === 0 && <span className='shrink-0 text-xs text-muted-foreground'>{doneOn(step, site)}</span>}
            {canExpand && (
              <span className='flex shrink-0 items-center gap-1.5'>
                {step.missing.length > 0 && (
                  <span className='rounded-full bg-warning/20 px-2 py-0.5 text-xs font-medium text-warning-foreground tabular-nums'>
                    {t('journey.missingCount', { count: step.missing.length })}
                  </span>
                )}
                <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform', expanded && 'rotate-180')} />
              </span>
            )}
          </>
        )
        return (
          <li key={step.key} className='relative flex gap-3 pb-5 last:pb-0' aria-current={step.key === current ? 'step' : undefined}>
            {!last && <span aria-hidden className={cn('absolute start-[0.8125rem] top-8 bottom-0 w-0.5 rounded-full', done ? 'bg-success/50' : 'bg-border')} />}
            <span
              aria-hidden
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                done && 'bg-success text-white',
                step.state === 'current' && 'bg-foreground text-background',
                step.state === 'later' && 'border-2 border-dashed border-border bg-background text-muted-foreground'
              )}
            >
              {done ? <Check className='size-4' /> : i + 1}
            </span>
            <div className='min-w-0 flex-1 pt-0.5'>
              {canExpand ? (
                <button type='button' onClick={() => setOpen(expanded ? undefined : step.key)} aria-expanded={expanded} className='flex min-h-6 w-full items-center gap-2 text-start'>
                  {heading}
                </button>
              ) : (
                <div className='flex min-h-6 items-center gap-2'>{heading}</div>
              )}
              <StepCheques step={step} site={site} />
              {step.key === current && step.missing.length > 0 && facts.length + step.missing.length > 1 && <StepProgress done={recorded} total={recorded + missingCount(step.missing)} />}
              {step.key === 'inspection' && (
                <div className='mt-2 empty:hidden'>
                  <LetterPrompt site={site} canEdit={canEdit} />
                </div>
              )}
              {expanded && (
                <div className='mt-3 space-y-3'>
                  {done && isSkipped(site, step.key) && <p className='text-xs text-muted-foreground'>{t('journey.skipped')}</p>}
                  {asked && step.missing.length > 0 && <StillNeeded facts={step.missing} />}
                  {facts.length > 0 && <StepFacts site={site} step={{ ...step, facts }} canEdit={canEdit} valueOf={(f) => factValue(site, f, t)} ltr={ltrFacts} />}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
