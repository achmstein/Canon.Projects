import { Fragment, useState } from 'react'
import {
  AirVent, Building2, CalendarCheck, CalendarDays, Check, ChevronDown, DoorOpen, DraftingCompass, FileCheck2, FileText, Flag, Hammer, Hash, HardHat, Hospital, KeyRound,
  Lock, type LucideIcon, Monitor, NotebookPen, Package, PackageCheck, PaintRoller, Plug, Printer, Receipt, ScanLine, Shield, ShieldCheck, Table2, Wallet, Zap,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SiteDto } from '@/web-api-client'
import { today } from '@/lib/format'
import { cn } from '@/lib/utils'
import { TickRow } from '@/components/ui/tick-row'
import { ListGroup, ListRow } from '@/components/ui/list-group'
import { factLabel } from '@/features/flows/facts'
import { useFlow } from '@/features/flows/flow-store'
import { approvalFacts, type FactKey, factSections, isTickable, type JourneyStep, lockedBy, optionalFacts, sectionInHand, tickPatch } from './journey'
import { useSaveFacts } from './use-save-facts'
import { missingFor, siteDocumentUrl } from '@/features/print/site-documents'

const factIcon: Record<FactKey, LucideIcon> = {
  inspectedOn: CalendarDays,
  powerCable: Plug,
  earthingCable: Zap,
  storage: Package,
  acCondition: AirVent,
  structuralChanges: Hammer,
  inspectionNotes: NotebookPen,
  electricalCable: Zap,
  breakerAmps: Zap,
  preliminaryDrawing: DraftingCompass,
  radiologyApprovedOn: ScanLine,
  hospitalApprovedOn: Hospital,
  executiveDrawing: DraftingCompass,
  siteReceivedOn: Building2,
  contractor: HardHat,
  contractNumber: FileText,
  estimateNumber: Hash,
  estimateSubmittedOn: CalendarCheck,
  preliminaryEstimate: Wallet,
  worksStartedOn: Hammer,
  leadGlassDoneOn: Shield,
  leadGlass: Wallet,
  deskNotes: NotebookPen,
  electricityDoneOn: Zap,
  trainingCertificateOn: FileCheck2,
  deskDoneOn: Table2,
  epoxy: Package,
  epoxyDoneOn: PaintRoller,
  thirdParty: PackageCheck,
  acInstalledOn: AirVent,
  acSupplier: AirVent,
  acUnits: Wallet,
  acInvoiceNumber: Receipt,
  keysReceivedOn: KeyRound,
  earthingCertificateOn: FileCheck2,
  leakageCertificateOn: FileCheck2,
  deviceEnteredOn: DoorOpen,
  siteFinishedOn: Flag,
  deviceModel: Monitor,
  deviceSerial: Hash,
  installedOn: CalendarCheck,
  finalInvoice: Wallet,
  invoiceNumber: Receipt,
  warrantyMonths: ShieldCheck,
}

/** How much of a step is in: what is recorded, out of that and what is still missing. */
export function StepProgress({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation()
  return (
    <div className='mt-2 flex items-center gap-2'>
      <div role='progressbar' aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={t('journey.progress', { done, total })} className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
        <div className='h-full rounded-full bg-success transition-[width] duration-500' style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <span aria-hidden className='text-xs text-muted-foreground tabular-nums'>
        {t('journey.progress', { done, total })}
      </span>
    </div>
  )
}

/**
 * A step's facts in a few named groups. Work to be done is ticked off, taking today as its day, which
 * can then be changed. While the step is under way only the group to work on is open; the others are a
 * line each that says what they still lack, and open when tapped. Anything else is a row to tap, green once it is in; those that wait for an earlier step stand together on one line that says for which.
 */
export function StepFacts({
  site,
  step,
  canEdit,
  valueOf,
  ltr,
}: {
  site: SiteDto
  step: JourneyStep
  canEdit: boolean
  valueOf: (fact: FactKey) => string | undefined
  ltr: FactKey[]
}) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const save = useSaveFacts(site)
  const inHand = sectionInHand(site, step)
  // Groups the user opened or folded themselves.
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const labelOf = (f: FactKey) => (
    <>
      {t(factLabel[f])}
      {!valueOf(f) && (approvalFacts.includes(f) || optionalFacts.includes(f)) && (
        <span className='text-xs text-muted-foreground'> ({t(approvalFacts.includes(f) ? 'drawings.either' : 'cheque.optional')})</span>
      )}
    </>
  )
  const edit = (f: FactKey) => start({ kind: 'facts', siteId: site.id, facts: [f] })
  return (
    <div className='space-y-4'>
      {factSections(step).map(({ key, facts }) => {
        const open = facts.filter((f) => !lockedBy(site, f))
        const locks = [...new Set(facts.map((f) => lockedBy(site, f)).filter((l) => l !== undefined))]
        const left = facts.filter((f) => step.missing.includes(f)).length
        // A group of one is as short as its own line.
        const folds = !!key && step.state === 'current' && facts.length > 1
        const shown = !folds || (toggled[key] ?? key === inHand)
        return (
          <ListGroup key={key ?? step.key} title={!folds && key && facts.length > 1 && t(`journey.sections.${key}`)}>
            {folds && (
              <li>
                <button
                  type='button'
                  aria-expanded={shown}
                  onClick={() => setToggled((s) => ({ ...s, [key]: !shown }))}
                  className='flex min-h-12 w-full items-center gap-2 px-4 py-2.5 text-start transition-colors hover:bg-muted/50 active:bg-muted'
                >
                  <span className='min-w-0 flex-1 text-sm font-semibold'>{t(`journey.sections.${key}`)}</span>
                  <span className={cn('flex shrink-0 items-center gap-1 text-xs', left === 0 ? 'font-medium text-success' : 'text-muted-foreground')}>
                    {left === 0 && <Check aria-hidden className='size-3.5' />}
                    {left === 0 ? t('journey.sectionDone') : t('journey.missingCount', { count: left })}
                  </span>
                  <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform', shown && 'rotate-180')} />
                </button>
              </li>
            )}
            {shown && open.map((f) => {
              const value = valueOf(f)
              if (isTickable(f))
                return (
                  <TickRow
                    key={f}
                    label={labelOf(f)}
                    value={value}
                    disabled={!canEdit || save.isPending}
                    onTick={() => save.mutate(tickPatch(f, today()))}
                    onEdit={() => edit(f)}
                  />
                )
              // Its items are any number of names, so they stand whole under the row.
              if (f === 'thirdParty' && value)
                return (
                  <Fragment key={f}>
                    <ListRow
                      icon={factIcon[f]}
                      iconClassName='bg-success/15 text-success'
                      label={labelOf(f)}
                      placeholder={canEdit ? t('common.edit') : undefined}
                      onClick={canEdit ? () => edit(f) : undefined}
                    />
                    <li className='px-4 py-3'>
                      <ul className='flex flex-wrap gap-1.5'>
                        {site.thirdParty.map((name) => (
                          <li key={name} className='inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs'>
                            <Check aria-hidden className='size-3.5 text-success' />
                            <bdi>{name}</bdi>
                          </li>
                        ))}
                      </ul>
                    </li>
                  </Fragment>
                )
              const row = (
                <ListRow
                  key={f}
                  icon={factIcon[f]}
                  iconClassName={cn('transition-colors', value && 'bg-success/15 text-success')}
                  label={labelOf(f)}
                  hint={f === 'powerCable' ? site.cableNotes : undefined}
                  value={value}
                  ltr={ltr.includes(f)}
                  placeholder={canEdit ? t('journey.add') : '—'}
                  missing={step.missing.includes(f)}
                  onClick={canEdit ? () => edit(f) : undefined}
                />
              )
              // Epoxy from our stores is asked for on paper: the request is ready as soon as its quantity is in.
              if (f === 'epoxy' && missingFor('store-issue', site).length === 0)
                return (
                  <Fragment key={f}>
                    {row}
                    <ListRow
                      icon={Printer}
                      iconClassName='bg-primary/10 text-primary'
                      label={t('documents.store-issue')}
                      placeholder={t('documents.print')}
                      missing
                      onClick={() => window.open(siteDocumentUrl(site.id, 'store-issue'), '_blank', 'noopener')}
                    />
                  </Fragment>
                )
              return row
            })}
            {shown && locks.map((lock) => (
              <li key={lock} className='space-y-2 bg-muted/30 px-4 py-3'>
                <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <Lock aria-hidden className='size-3.5' />
                  {t(`journey.after.${lock}`)}
                </span>
                <ul className='flex flex-wrap gap-1.5'>
                  {facts
                    .filter((f) => lockedBy(site, f) === lock)
                    .map((f) => {
                      const Icon = factIcon[f]
                      return (
                        <li key={f} className='inline-flex items-center gap-1.5 rounded-full border border-dashed bg-card px-2.5 py-1 text-xs text-muted-foreground'>
                          <Icon aria-hidden className='size-3.5' />
                          {t(factLabel[f])}
                        </li>
                      )
                    })}
                </ul>
              </li>
            ))}
          </ListGroup>
        )
      })}
    </div>
  )
}
