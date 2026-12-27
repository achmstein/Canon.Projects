import { Fragment } from 'react'
import {
  AirVent, Building2, CalendarCheck, CalendarDays, DoorOpen, DraftingCompass, FileCheck2, FileText, Flag, Hammer, Hash, HardHat, Hospital, KeyRound,
  Lock, type LucideIcon, Monitor, NotebookPen, Package, PackageCheck, PaintRoller, Plug, Receipt, ScanLine, Shield, ShieldCheck, Table2, Wallet, Zap,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SiteDto } from '@/web-api-client'
import { date, today } from '@/lib/format'
import { cn } from '@/lib/utils'
import { TickRow } from '@/components/ui/tick-row'
import { ListGroup, ListRow } from '@/components/ui/list-group'
import { factLabel } from '@/features/flows/facts'
import { useFlow } from '@/features/flows/flow-store'
import { approvalFacts, type FactKey, factSections, isTickable, type JourneyStep, lockedBy, thirdParty, tickPatch } from './journey'
import { useSaveFacts } from './use-save-facts'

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
 * can then be changed; anything else is a row to tap, green once it is in; those that wait for an earlier step stand together on one line that says for which.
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
  const edit = (f: FactKey) => start({ kind: 'facts', siteId: site.id, facts: [f] })
  return (
    <div className='space-y-4'>
      {factSections(step).map(({ key, facts }) => {
        const open = facts.filter((f) => !lockedBy(site, f))
        const locks = [...new Set(facts.map((f) => lockedBy(site, f)).filter((l) => l !== undefined))]
        return (
          <ListGroup key={key ?? step.key} title={key && t(`journey.sections.${key}`)}>
            {open.map((f) => {
              const value = valueOf(f)
              if (isTickable(f))
                return (
                  <TickRow
                    key={f}
                    label={
                      <>
                        {t(factLabel[f])}
                        {!value && approvalFacts.includes(f) && <span className='text-xs text-muted-foreground'> ({t('drawings.either')})</span>}
                      </>
                    }
                    value={value}
                    disabled={!canEdit || save.isPending}
                    onTick={() => save.mutate(tickPatch(f, today()))}
                    onEdit={() => edit(f)}
                  />
                )
              if (f === 'thirdParty' && thirdParty.some((p) => site[p.needs]))
                return (
                  <Fragment key={f}>
                    <ListRow icon={factIcon[f]} label={t(factLabel[f])} placeholder={canEdit ? t('common.edit') : undefined} onClick={canEdit ? () => edit(f) : undefined} />
                    {thirdParty
                      .filter((p) => site[p.needs])
                      .map((p) => (
                        <TickRow
                          key={p.name}
                          label={t('preparation.supplied', { name: p.name })}
                          value={site[p.done] ? date(site[p.done]) : undefined}
                          disabled={!canEdit || save.isPending}
                          onTick={() => save.mutate({ [p.done]: today() })}
                          onEdit={() => edit(f)}
                        />
                      ))}
                  </Fragment>
                )
              return (
                <ListRow
                  key={f}
                  icon={factIcon[f]}
                  iconClassName={cn('transition-colors', value && 'bg-success/15 text-success')}
                  label={t(factLabel[f])}
                  hint={f === 'powerCable' ? site.cableNotes : undefined}
                  value={value}
                  ltr={ltr.includes(f)}
                  placeholder={canEdit ? t('journey.add') : '—'}
                  missing={step.missing.includes(f)}
                  onClick={canEdit ? () => edit(f) : undefined}
                />
              )
            })}
            {locks.map((lock) => (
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
