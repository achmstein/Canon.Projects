import { CheckCircle2, Hourglass, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PaymentAction, PaymentStatus, PaymentTrack, type SiteDto, SitePhase } from '@/web-api-client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { NextStep } from '@/components/next-step'
import { factLabel, pagesFor } from '@/features/flows/facts'
import { dueAcCheque, type Flow, isAcCheque, startText, suggestFor, useFlow, workFlow } from '@/features/flows/flow-store'
import { chequeShare, type FactKey, journeyOf, lockedBy, shownSteps } from './journey'

/** A cheque that was requested and not paid out yet, as the flow that records it was. */
function awaitedCheque(site: SiteDto): Extract<Flow, { kind: 'cheque' }> | undefined {
  const find = (track: PaymentTrack, payments: SiteDto['payments']) => {
    const p = payments.find((x) => x.status === PaymentStatus.Requested)
    return p && { kind: 'cheque' as const, siteId: site.id, track, stage: p.stage, action: PaymentAction.Pay as const }
  }
  return find(PaymentTrack.Contractor, site.payments) ?? find(PaymentTrack.AirConditioning, site.acPayments)
}

/** What the preparation asks for next: the first few of its items that can be recorded. */
function nextItems(site: SiteDto): FactKey[] {
  const missing = journeyOf(site).find((s) => s.key === 'preparation')!.missing.filter((f) => !lockedBy(site, f))
  return pagesFor(missing)[0] ?? []
}

/**
 * The one thing to do on a site now, why, and the button that does it. Anything else that can go on
 * meanwhile is a quieter button under it: the work on the site, and the air conditioning's cheque when it is due too.
 */
export function SiteNow({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const awaited = awaitedCheque(site)
  const next = suggestFor(site)
  const steps = journeyOf(site).filter((s) => shownSteps.includes(s.key))
  const at = steps.findIndex((s) => s.state === 'current')

  if (!next && !awaited) {
    const settled = site.phase === SitePhase.Completed
    const Icon = settled ? CheckCircle2 : Hourglass
    return (
      <section className='flex items-center gap-3 rounded-2xl border bg-muted/40 p-4'>
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground', settled && 'bg-success/15 text-success')}>
          <Icon aria-hidden className='size-5' />
        </span>
        <div className='space-y-1'>
          <h3 className='text-sm font-semibold'>{t(settled ? 'now.settled' : 'now.nothing')}</h3>
          {!settled && <NextStep site={site} />}
        </div>
      </section>
    )
  }

  const main = next ?? awaited!
  const others = next
    ? [
        awaited ?? (next.kind === 'cheque' ? workFlow(site) : undefined),
        next.kind === 'acInvoice' || isAcCheque(next) ? undefined : dueAcCheque(site),
      ].filter((f) => f !== undefined)
    : []
  const items = main.kind === 'step' && main.step === 'preparation' ? nextItems(site) : []
  const kind = (f: Flow) => (f.kind === 'step' ? f.step : f.kind === 'cheque' && f.action === PaymentAction.Pay ? 'awaited' : f.kind)
  const stage = (f: Flow) => ('stage' in f ? chequeShare(f.track, f.stage) : '')
  const label = (f: Flow) => (kind(f) === 'awaited' ? t(isAcCheque(f) ? 'now.recordAcPaid' : 'now.recordPaid', { stage: stage(f) }) : t(...startText(f)))
  const what = isAcCheque(main) ? { cheque: 'acCheque', awaited: 'acAwaited' }[kind(main) as 'cheque' | 'awaited'] : kind(main)

  return (
    <section aria-label={t('now.title')} className='rounded-2xl border-2 border-foreground/80 bg-card p-4 shadow-sm'>
      <div className='flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground'>
        <span className='flex items-center gap-1.5'>
          <Sparkles aria-hidden className='size-3.5' />
          {t('now.title')}
        </span>
        {at >= 0 && <span className='tabular-nums'>{t('now.stepOf', { at: at + 1, of: steps.length })}</span>}
      </div>
      <h3 className='mt-2 text-lg leading-snug font-semibold'>{t(`now.what.${what}`, { stage: stage(main) })}</h3>
      <p className='mt-0.5 text-sm text-muted-foreground'>
        {items.length > 0 ? t('now.items', { what: items.map((f) => t(factLabel[f])).join(t('flow.comma')) }) : t(`now.why.${kind(main)}`, { stage: stage(main) })}
      </p>
      {canEdit && (
        <div className='mt-3 grid gap-2 sm:flex sm:flex-wrap'>
          <Button size='lg' className='h-11 rounded-xl text-base' onClick={() => start(items.length > 0 ? { kind: 'facts', siteId: site.id, facts: items } : main)}>
            {items.length > 0 ? t('now.recordItems') : label(main)}
          </Button>
          {others.map((other) => (
            <Button key={label(other)} size='lg' variant='outline' className='h-11 rounded-xl' onClick={() => start(other)}>
              {label(other)}
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}
