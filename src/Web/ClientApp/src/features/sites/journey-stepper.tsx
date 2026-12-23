import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { AcCheck, EpoxySupply, FoundCheck, type SiteDto } from '@/web-api-client'
import { date, money, quantity } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ListGroup, ListRow } from '@/components/ui/list-group'
import { factLabel } from '@/features/flows/facts'
import { type Flow, startText, useFlow } from '@/features/flows/flow-store'
import { durationText } from '@/features/print/site-documents'
import { type FactKey, isSkipped, type JourneyStep, journeyOf, lockedBy, thirdParty } from './journey'
import { LetterPrompt } from './letter-prompt'

/** Facts that read left to right in either language: codes and numbers. */
const ltrFacts: FactKey[] = ['contractNumber', 'invoiceNumber', 'deviceModel', 'deviceSerial', 'electricalCable', 'acInvoiceNumber', 'estimateNumber']

/** A fact as the site shows it, or nothing when it is not entered. */
function factValue(site: SiteDto, key: FactKey, t: (k: string) => string): string | undefined {
  switch (key) {
    case 'preliminaryEstimate':
    case 'finalInvoice':
      return site[key] != null ? money(site[key]) : undefined
    case 'acUnits':
      return site.acUnits ? money(site.acUnits) : undefined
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
      return site[key] ? date(site[key]) : undefined
    case 'cables':
    case 'storage':
    case 'structuralChanges': {
      if (site[key] === FoundCheck.NotChecked) return undefined
      const more = key === 'storage' && site.storageOn ? date(site.storageOn) : undefined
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

/** One line under the step's name: where the step stands, in the site's own facts. */
function stepStatus(step: JourneyStep, site: SiteDto, t: TFunction): string {
  const k = `journey.${step.key}`
  if (isSkipped(site, step.key)) return t('journey.skipped')
  switch (step.key) {
    case 'inspection':
      return step.state === 'done' ? t(`${k}.done`, { date: date(site.inspectedOn) }) : t(`${k}.current`)
    case 'drawings':
      return t(step.state === 'done' ? `${k}.done` : `${k}.current`)
    case 'preparation':
      return step.state === 'done' ? t(`${k}.done`, { date: date(site.preparedOn) }) : t(`${k}.current`)
    case 'installation':
      return step.state === 'done' ? (site.installedOn ? t(`${k}.doneOn`, { date: date(site.installedOn) }) : t(`${k}.done`)) : t(`${k}.current`)
    case 'handover':
      return site.deliveredOn ? t(`${k}.doneOn`, { date: date(site.deliveredOn) }) : t(step.state === 'done' ? `${k}.done` : `${k}.current`)
    case 'dues':
      return site.fundsReceivedOn ? t(`${k}.done`, { date: date(site.fundsReceivedOn) }) : t(`${k}.current`)
    case 'settled':
      return step.state === 'done' ? t(`${k}.done`) : site.paidStage ? t(`${k}.paidUpTo`, { stage: site.paidStage }) : t(`${k}.current`)
  }
}

/** The flow a step's own button starts, beyond filling in facts: the inspection, the drawings, the preparation, the hand-over and the contract dues. */
function stepFlow(step: JourneyStep, site: SiteDto): Flow | undefined {
  if (step.state === 'done') return undefined
  // The inspection, the drawings and the preparation open only in their turn, and the hand-over once the device is installed.
  if ((step.key === 'inspection' || step.key === 'drawings' || step.key === 'preparation') && step.state === 'current') return { kind: 'step', siteId: site.id, step: step.key }
  if (step.key === 'handover' && site.installedOn) return { kind: 'handover', siteId: site.id }
  if (step.key === 'dues') return { kind: 'dues', siteId: site.id }
  return undefined
}

/**
 * The site's road: Inspection → Drawings → Preparation → Installation → Hand-over → Contract dues → Settled. Each step shows
 * where it stands and what it still lacks, and fills that in with a short flow, so nothing has
 * to be known on the first day.
 */
export function JourneyStepper({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const steps = journeyOf(site)
  const [open, setOpen] = useState<string | undefined>(() => steps.find((s) => s.state === 'current')?.key)

  return (
    <ol className='rounded-2xl border bg-card p-2'>
      {steps.map((step, i) => {
        const last = i === steps.length - 1
        const expanded = open === step.key
        const flow = stepFlow(step, site)
        const canExpand = step.facts.length > 0
        const fillable = step.missing.filter((f) => !lockedBy(site, f))
        return (
          <li key={step.key} className='relative'>
            {!last && (
              <span
                aria-hidden
                className={cn('absolute start-[1.4rem] top-10 bottom-0 w-0.5 rounded-full', step.state === 'done' ? 'bg-success/50' : 'bg-border')}
              />
            )}
            <div className='flex gap-3 rounded-xl p-2'>
              <span
                aria-hidden
                className={cn(
                  'relative z-10 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  step.state === 'done' && 'bg-success text-white',
                  step.state === 'current' && 'bg-background ring-2 ring-primary',
                  step.state === 'later' && 'border-2 border-dashed border-border bg-background text-muted-foreground'
                )}
              >
                {step.state === 'done' ? <Check className='size-4' /> : i + 1}
              </span>
              <div className='min-w-0 flex-1 pb-1'>
                <button
                  type='button'
                  disabled={!canExpand}
                  onClick={() => setOpen(expanded ? undefined : step.key)}
                  aria-expanded={canExpand ? expanded : undefined}
                  className='flex w-full items-start justify-between gap-2 text-start disabled:cursor-default'
                >
                  <span className='min-w-0'>
                    <span className={cn('block text-sm font-semibold', step.state === 'later' && 'text-muted-foreground')}>{t(`journey.${step.key}.title`)}</span>
                    <span className='block text-xs text-muted-foreground'>{stepStatus(step, site, t)}</span>
                  </span>
                  <span className='flex shrink-0 items-center gap-1.5'>
                    {step.state !== 'later' && step.missing.length > 0 && (
                      <span className='rounded-full bg-warning/20 px-2 py-0.5 text-xs font-medium text-warning-foreground tabular-nums'>
                        {t('journey.missingCount', { count: step.missing.length })}
                      </span>
                    )}
                    {canExpand && <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', expanded && 'rotate-180')} />}
                  </span>
                </button>

                {canEdit && flow && (
                  <Button size='sm' className='mt-2 rounded-full' onClick={() => start(flow)}>
                    {t(...startText(flow))}
                  </Button>
                )}

                {step.key === 'inspection' && (
                  <div className='mt-2 empty:hidden'>
                    <LetterPrompt site={site} canEdit={canEdit} />
                  </div>
                )}

                {expanded && (
                  <div className='mt-3 space-y-3 animate-in fade-in-0 slide-in-from-top-1'>
                    <ListGroup>
                      {step.facts.map((f) => {
                        const value = factValue(site, f, t)
                        const lock = lockedBy(site, f)
                        const missing = step.missing.includes(f) && !lock
                        return (
                          <ListRow
                            key={f}
                            label={t(factLabel[f])}
                            hint={f === 'cables' ? site.cableNotes : undefined}
                            value={value}
                            ltr={ltrFacts.includes(f)}
                            placeholder={lock ? t(`journey.after.${lock}`) : canEdit ? t('journey.add') : '—'}
                            missing={missing}
                            onClick={canEdit && !lock ? () => start({ kind: 'facts', siteId: site.id, facts: [f] }) : undefined}
                          />
                        )
                      })}
                    </ListGroup>
                    {canEdit && !flow && fillable.length > 1 && (
                      <Button size='sm' className='w-full rounded-xl' onClick={() => start({ kind: 'facts', siteId: site.id, facts: fillable })}>
                        <Plus />
                        {t('journey.fillAll', { count: fillable.length })}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
