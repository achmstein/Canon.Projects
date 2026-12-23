import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, FileWarning, Info, MoreHorizontal, Pencil, Printer, Trash2, Undo2, FileCheck2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import {
  PaymentAction,
  PaymentRequest,
  PaymentStatus,
  PaymentTrack,
  SiteAlert,
  type SiteDto,
  StageBlocker,
  type StagePaymentDto,
} from '@/web-api-client'
import { sitesApi } from '@/lib/api'
import { date, dateTime, money, percent } from '@/lib/format'
import { useContractors, useEngineers, useRefresh } from '@/lib/queries'
import { alertTone, phaseTone } from '@/lib/tone'
import { cn } from '@/lib/utils'
import { useCanEdit, useIsAdmin } from '@/stores/auth-store'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Button } from '@/components/ui/button'
import { ListGroup, ListRow } from '@/components/ui/list-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { MoneyBar, MoneyLegend } from '@/components/money-bar'
import { NextStep } from '@/components/next-step'
import { DetailSheet, PropertyList } from '@/components/page'
import { StageProgress } from '@/components/stage-progress'
import { StatusBadge } from '@/components/status-badge'
import { certificates, missingFor, siteDocumentUrl, siteDocuments, type SiteDocument } from '@/features/print/site-documents'
import { chequeRequestUrl } from '@/features/print/cheque-request'
import { useFlow } from '@/features/flows/flow-store'
import { type FactKey } from './journey'
import { JourneyStepper } from './journey-stepper'
import { SiteForm } from './site-form'

/** One site over whatever page it was opened from (?site=<id>): its money, its four cheques, its history. */
export function SiteSheet() {
  const { t } = useTranslation()
  const { id, close } = useSiteSheet()
  const canEdit = useCanEdit()
  const isAdmin = useIsAdmin()
  const refresh = useRefresh()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const query = useQuery({ queryKey: ['site', id], queryFn: () => sitesApi.getSite(id!), enabled: !!id })
  const site = query.data

  const remove = useMutation({
    mutationFn: () => sitesApi.deleteSite(id!),
    onSuccess: () => {
      toast.success(t('sites.deleted'))
      setDeleting(false)
      close()
      refresh()
    },
  })

  return (
    <>
      <DetailSheet
        open={!!id}
        onOpenChange={(open) => !open && close()}
        loading={query.isLoading || !site}
        title={site?.name}
        badges={
          site && (
            <>
              <StatusBadge tone={phaseTone(site.phase)}>{t(`phase.${site.phase}`)}</StatusBadge>
              {site.isDelivered && <StatusBadge tone='neutral'>{site.deliveredOn ? t('journey.handover.doneOn', { date: date(site.deliveredOn) }) : t('sites.delivered')}</StatusBadge>}
              {site.fundsReceivedOn && (
                <StatusBadge tone='neutral'>{t('sites.fundsReceived', { date: date(site.fundsReceivedOn) })}</StatusBadge>
              )}
            </>
          )
        }
        description={
          site && (
            <>
              {[site.contractorName, site.engineerName].filter(Boolean).join(' · ')}
              {site.contractNumber && (
                <>
                  {' · '}
                  {t('sites.contract')} <bdi dir='ltr'>{site.contractNumber}</bdi>
                </>
              )}
            </>
          )
        }
        actions={
          site &&
          canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='ghost' size='icon' aria-label={t('common.more')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem onClick={() => setEditing(true)}>
                  <Pencil />
                  {t('journey.editAll')}
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem variant='destructive' onClick={() => setDeleting(true)}>
                    <Trash2 />
                    {t('common.delete')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
        notice={
          site &&
          site.alerts.length > 0 && (
            <div className='flex flex-wrap gap-2'>
              {site.alerts.map((a) => (
                <StatusBadge key={a} tone={alertTone(a)}>
                  {t(`alert.${a}`)}
                </StatusBadge>
              ))}
            </div>
          )
        }
        properties={site && <SiteFacts site={site} canEdit={canEdit} />}
      >
        {site && (
          <Tabs defaultValue='payments'>
            <TabsList>
              <TabsTrigger value='payments'>{t('sites.payments')}</TabsTrigger>
              <TabsTrigger value='documents'>{t('sites.documents')}</TabsTrigger>
              <TabsTrigger value='history'>{t('sites.history')}</TabsTrigger>
            </TabsList>
            <TabsContent value='payments' className='pt-4'>
              <Payments site={site} canEdit={canEdit} />
            </TabsContent>
            <TabsContent value='documents' className='pt-4'>
              <Documents site={site} canEdit={canEdit} />
            </TabsContent>
            <TabsContent value='history' className='pt-3'>
              <History id={site.id} />
            </TabsContent>
          </Tabs>
        )}
      </DetailSheet>

      {editing && site && <SiteForm key={site.version} open onOpenChange={setEditing} site={site} />}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('sites.deleteTitle')}
        desc={t('sites.deleteConfirm', { name: site?.name })}
        confirmText={t('common.delete')}
        destructive
        isLoading={remove.isPending}
        handleConfirm={() => remove.mutate()}
      />
    </>
  )
}

function SiteFacts({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  return (
    <div className='space-y-5'>
      <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
        <div>
          <div className='text-xs text-muted-foreground'>{t('money.remaining')}</div>
          <div className='text-3xl font-semibold tracking-tight'>{site.finalInvoice != null ? money(site.remaining) : '—'}</div>
          <div className='text-xs text-muted-foreground'>
            {site.finalInvoice != null ? t('money.ofTotal', { total: money(site.total) }) : t('journey.noInvoiceYet')}
          </div>
        </div>
        <div className='flex flex-col items-end gap-1.5'>
          <NextStep site={site} />
          <div className='flex items-center gap-2'>
            <StageProgress stage={site.paidStage} />
            {site.lastPaidOn && (
              <span className='text-xs text-muted-foreground'>{t('sites.lastPaid', { date: date(site.lastPaidOn) })}</span>
            )}
          </div>
        </div>
      </div>
      {site.finalInvoice != null && (
        <>
          <MoneyBar values={site} />
          <MoneyLegend values={site} />
        </>
      )}
      <JourneyStepper site={site} canEdit={canEdit} />
      {site.notes && <PropertyList className='rounded-xl bg-muted/50 p-4' items={[{ label: t('sites.notes'), value: site.notes, wide: true }]} />}
    </div>
  )
}

/** The site's papers besides the cheque requests: each one prints once the site holds what it says. */
function Documents({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const own = siteDocuments.filter((d) => !certificates.includes(d))
  return (
    <div className='space-y-5'>
      <DocumentList site={site} docs={own} canEdit={canEdit} />
      <ReceivedPapers site={site} canEdit={canEdit} />
      <DocumentList
        site={site}
        docs={certificates}
        canEdit={canEdit}
        title={t('documents.certificates')}
        footer={
          <>
            {t('documents.certificatesHint')}
            {site.contractNumber && (
              <>
                {' '}
                <bdi dir='ltr'>{site.contractNumber}</bdi>
              </>
            )}
          </>
        }
      />
    </div>
  )
}

/** Papers the site receives rather than prints: the day each arrived, or Add. */
function ReceivedPapers({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const papers = [
    ['earthingCertificateOn', 'earthing'],
    ['leakageCertificateOn', 'leakage'],
  ] as const
  return (
    <ListGroup title={t('documents.received')}>
      {papers.map(([key, name]) => (
        <ListRow
          key={key}
          icon={site[key] ? FileCheck2 : FileWarning}
          iconClassName={site[key] ? 'bg-success/15 text-success' : 'bg-warning/20 text-warning-foreground'}
          label={t(`documents.${name}`)}
          hint={site[key] ? t('documents.receivedOn', { date: date(site[key]) }) : t('documents.notReceived')}
          placeholder={canEdit ? (site[key] ? t('common.edit') : t('journey.add')) : undefined}
          missing={!site[key]}
          onClick={canEdit ? () => start({ kind: 'facts', siteId: site.id, facts: [key] }) : undefined}
        />
      ))}
    </ListGroup>
  )
}

/** Papers as rows: tap one that is ready to print it, or one that lacks something to fill that in. */
function DocumentList({ site, docs, canEdit, title, footer }: { site: SiteDto; docs: SiteDocument[]; canEdit: boolean; title?: string; footer?: React.ReactNode }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  // The hand-over is a step of its own: asked for once the other details are in, and in its turn.
  const fill = (missing: string[]) => {
    const facts = missing.filter((m) => m !== 'handover') as FactKey[]
    if (facts.length) return () => start({ kind: 'facts', siteId: site.id, facts })
    if (site.installedOn) return () => start({ kind: 'handover', siteId: site.id })
    return site.preparationPassed ? () => start({ kind: 'step', siteId: site.id, step: 'installation' }) : undefined
  }
  return (
    <ListGroup title={title} footer={footer}>
      {docs.map((doc) => {
        const missing = missingFor(doc, site)
        const ready = missing.length === 0
        return (
          <ListRow
            key={doc}
            icon={ready ? Printer : FileWarning}
            iconClassName={ready ? 'bg-primary/10 text-primary' : 'bg-warning/20 text-warning-foreground'}
            label={t(`documents.${doc}`)}
            hint={ready ? t(`documents.${doc}Hint`) : t('documents.needs', { what: missing.map((m) => t(`documents.missing.${m}`)).join(' · ') })}
            placeholder={ready ? t('documents.print') : canEdit ? t('journey.add') : undefined}
            missing
            onClick={
              ready
                ? () => window.open(siteDocumentUrl(site.id, doc), '_blank', 'noopener')
                : canEdit
                  ? fill(missing)
                  : undefined
            }
          />
        )
      })}
    </ListGroup>
  )
}

type Step = { stage: number; action: PaymentAction.Request | PaymentAction.Pay }

/** Whose cheques a timeline shows: the contractor's four, or the air conditioning supplier's two. */
type Track = PaymentTrack.Contractor | PaymentTrack.AirConditioning

const trackOf = (site: SiteDto, track: Track) =>
  track === PaymentTrack.AirConditioning
    ? { payments: site.acPayments, beneficiary: site.acSupplier ?? '', print: (stage: number) => chequeRequestUrl(site.id, stage, 'ac') }
    : { payments: site.payments, beneficiary: site.contractorName, print: (stage: number) => chequeRequestUrl(site.id, stage) }

/**
 * What a cheque's amount comes from. With an estimate entered, the 60% is a share of it and each later
 * cheque tops up what was paid to its stage's part of the final invoice; otherwise it is a plain share.
 */
function amountBasis(site: SiteDto, track: Track, p: StagePaymentDto, t: TFunction): string {
  if (track === PaymentTrack.AirConditioning || site.preliminaryEstimate == null) return percent(p.share)
  return p.stage === 60 ? t('sites.basisEstimate') : t('sites.basisFinal', { stage: p.stage })
}

/** The contractor's four cheques and, when the site has air conditioning, its supplier's two. */
function Payments({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  // The 60% needs the preliminary estimate; every later cheque, the final invoice.
  const first = site.payments.find((p) => p.stage === 60)
  const needsEstimate = !first?.amountKnown && first?.status !== PaymentStatus.Paid
  const hasAc = site.acUnits > 0 || !!site.acSupplier || site.acPayments.some((p) => p.status !== PaymentStatus.NotRequested)
  return (
    <div className='space-y-6'>
      {/* Amounts come from the estimate, then the final invoice: until each is known, say so and how to add it. */}
      {site.finalInvoice == null && (
        <div className='flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-3'>
          <Info className='size-5 shrink-0 text-warning-foreground' />
          <p className='min-w-0 flex-1 text-sm'>{t(needsEstimate ? 'sites.amountsAfterEstimate' : 'sites.amountsAfterInvoice')}</p>
          {canEdit && (
            <Button
              size='sm'
              className='shrink-0 rounded-full'
              onClick={() => start({ kind: 'facts', siteId: site.id, facts: needsEstimate ? ['preliminaryEstimate'] : ['finalInvoice', 'invoiceNumber'] })}
            >
              {t(needsEstimate ? 'sites.addEstimate' : 'sites.addInvoice')}
            </Button>
          )}
        </div>
      )}
      <PaymentTimeline site={site} track={PaymentTrack.Contractor} canEdit={canEdit} />
      {hasAc && (
        <section className='space-y-3'>
          <h3 className='text-sm font-semibold'>
            {t('sites.acPayments')}
            {site.acSupplier && <span className='font-normal text-muted-foreground'> · {site.acSupplier}</span>}
          </h3>
          {site.acSupplier ? (
            <PaymentTimeline site={site} track={PaymentTrack.AirConditioning} canEdit={canEdit} />
          ) : (
            <p className='text-xs text-muted-foreground'>{t('sites.acNoSupplier')}</p>
          )}
        </section>
      )}
      <p className='flex gap-2 text-xs text-muted-foreground'>
        <Info className='mt-0.5 size-3.5 shrink-0' />
        {t('cheque.howTo')}
      </p>
    </div>
  )
}

/**
 * One track's stages as a timeline, in order. Each stage's cheque is requested, then paid; only
 * the first unpaid stage can move, and only the latest step can be undone.
 */
function PaymentTimeline({ site, track, canEdit }: { site: SiteDto; track: Track; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const setStep = (step: Step) => start({ kind: 'cheque', siteId: site.id, track, stage: step.stage, action: step.action })
  const [undoing, setUndoing] = useState<StagePaymentDto>()
  const update = usePaymentUpdate(site, track)
  const { payments, print } = trackOf(site, track)
  const overdue = track === PaymentTrack.Contractor && site.alerts.includes(SiteAlert.ChequeOverdue)

  const current = payments.find((p) => p.status !== PaymentStatus.Paid)
  const latest = [...payments].reverse().find((p) => p.status !== PaymentStatus.NotRequested)

  return (
    <div>
      <ol>
        {payments.map((p, i) => {
          const isCurrent = p.stage === current?.stage
          const last = i === payments.length - 1
          const paid = p.status === PaymentStatus.Paid
          const requested = p.status === PaymentStatus.Requested
          const fromEstimate = track === PaymentTrack.Contractor && p.stage === 60
          // The first unpaid stage can move only once its own condition is met.
          const blocked = isCurrent && !requested && p.blocker !== StageBlocker.None
          return (
            <li key={p.stage} className='relative flex gap-4 pb-4 last:pb-0'>
              {!last && (
                <span
                  aria-hidden
                  className={cn('absolute start-[15px] top-9 bottom-0 w-0.5 rounded-full', paid ? 'bg-success/60' : 'bg-border')}
                />
              )}
              <span
                aria-hidden
                className={cn(
                  'relative z-10 mt-3 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  paid && 'bg-success text-white',
                  requested && 'bg-background ring-2 ring-warning',
                  !paid && !requested && isCurrent && 'bg-background ring-2 ring-foreground',
                  !paid && !requested && !isCurrent && 'border-2 border-dashed border-border bg-background text-muted-foreground'
                )}
              >
                {paid ? <Check className='size-4' /> : p.stage}
              </span>

              <div
                className={cn(
                  'flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-4 py-3',
                  isCurrent && 'border-foreground/20 shadow-sm',
                  !paid && !requested && !isCurrent && 'bg-transparent'
                )}
              >
                <div className='min-w-0 flex-1'>
                  <div className='flex flex-wrap items-baseline gap-x-2'>
                    <span className={cn('text-base font-semibold tabular-nums', !paid && !requested && !isCurrent && 'text-muted-foreground')}>
                      {p.amountKnown ? money(p.amount) : <span className='text-sm font-normal text-muted-foreground'>{t(fromEstimate ? 'sites.afterEstimate' : 'sites.afterInvoice')}</span>}
                    </span>
                    <span className='text-xs text-muted-foreground'>
                      {t('dashboard.tranche', { stage: p.stage })} · {amountBasis(site, track, p, t)}
                    </span>
                  </div>
                  <div className='mt-0.5 text-xs text-muted-foreground'>
                    {paid && (
                      <>
                        {t('cheque.paidOn', { date: date(p.paidOn) })}
                        {p.chequeNumber && (
                          <>
                            {' · '}
                            {t('cheque.number_short', { number: '' })}
                            <bdi dir='ltr'>{p.chequeNumber}</bdi>
                          </>
                        )}
                      </>
                    )}
                    {requested && (
                      <span className={cn(overdue && 'text-destructive')}>
                        {p.requestedOn ? t('cheque.requestedOn', { date: date(p.requestedOn) }) : t('payment.Requested')}
                        {p.daysWaiting != null && ` · ${t('cheque.waitingDays', { count: p.daysWaiting })}`}
                      </span>
                    )}
                    {blocked && t(track === PaymentTrack.AirConditioning ? `blocker.ac.${p.blocker}` : `blocker.${p.blocker}`, { date: date(p.dueOn) })}
                    {!paid && !requested && isCurrent && !blocked && t(p.amountKnown ? 'cheque.dueNow' : fromEstimate ? 'cheque.noAmount60' : 'cheque.noAmount')}
                    {!paid && !requested && !isCurrent && t('cheque.after', { stage: payments[i - 1]?.stage })}
                  </div>
                </div>

                {(canEdit || requested || paid) && (
                  <div className='flex items-center gap-1'>
                    {canEdit && isCurrent && !requested && !blocked && (
                      <>
                        <Button
                          variant='link'
                          size='sm'
                          className='text-muted-foreground'
                          onClick={() => setStep({ stage: p.stage, action: PaymentAction.Pay })}
                        >
                          {t('cheque.payDirect')}
                        </Button>
                        <Button size='sm' onClick={() => setStep({ stage: p.stage, action: PaymentAction.Request })}>
                          {t('cheque.request')}
                        </Button>
                      </>
                    )}
                    {canEdit && isCurrent && requested && (
                      <Button size='sm' onClick={() => setStep({ stage: p.stage, action: PaymentAction.Pay })}>
                        {t('cheque.pay')}
                      </Button>
                    )}
                    {(requested || paid) && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button asChild variant='ghost' size='icon' className='size-8'>
                            <a href={print(p.stage)} target='_blank' rel='noreferrer' aria-label={t('cheque.print')}>
                              <Printer />
                            </a>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t('cheque.print')}</TooltipContent>
                      </Tooltip>
                    )}
                    {canEdit && latest?.stage === p.stage && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant='ghost' size='icon' className='size-8' aria-label={t('cheque.undo')} onClick={() => setUndoing(p)}>
                            <Undo2 />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t('cheque.undo')}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <ConfirmDialog
        open={!!undoing}
        onOpenChange={(open) => !open && setUndoing(undefined)}
        title={t('cheque.undoTitle', { stage: undoing?.stage })}
        desc={undoing?.status === PaymentStatus.Paid ? t('cheque.undoPaid') : t('cheque.undoRequested')}
        confirmText={t('cheque.undo')}
        isLoading={update.isPending}
        handleConfirm={() =>
          undoing &&
          update.mutate(
            { stage: undoing.stage, action: PaymentAction.Undo },
            { onSuccess: () => (setUndoing(undefined), toast.success(t('cheque.undone'))) }
          )
        }
      />
    </div>
  )
}

function usePaymentUpdate(site: SiteDto, track: Track) {
  const queryClient = useQueryClient()
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ stage, action, on, chequeNumber }: { stage: number; action: PaymentAction; on?: string; chequeNumber?: string }) =>
      sitesApi.updatePayment(site.id, stage, new PaymentRequest({ action, on, chequeNumber, version: site.version, track })),
    onSuccess: (updated) => {
      queryClient.setQueryData(['site', site.id], updated)
      refresh()
    },
  })
}

function History({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const query = useQuery({ queryKey: ['site-history', id], queryFn: () => sitesApi.getSiteHistory(id) })
  const contractors = useContractors().data ?? []
  const engineers = useEngineers().data ?? []
  // A stage's cheque is logged as e.g. "Payment80.Status": shown as "80% stage · status".
  const field = (name: string) => {
    const m = /^(Ac)?Payment(\d+)\.(\w+)$/.exec(name)
    if (m) return `${t(m[1] ? 'history.acTranche' : 'dashboard.tranche', { stage: m[2] })} · ${t(`fields.payment.${m[3]}`)}`
    return i18n.exists(`fields.${name}`) ? t(`fields.${name}`) : name
  }
  const value = (name: string, v: string | undefined) => {
    if (v == null || v === '') return '—'
    if (name.endsWith('.Status')) return t(`payment.${v}`)
    if (name === 'Cables' || name === 'Storage' || name === 'StructuralChanges') return t(`foundCheck.${v}`)
    if (name === 'AcCondition') return t(`acCheck.${v}`)
    if (name === 'EpoxySupply') return t(`epoxySupply.${v}`)
    if (v === 'true') return t('common.yes')
    if (v === 'false') return t('common.no')
    // People and firms by name, days as the app writes them, not as stored.
    if (name === 'ContractorId') return contractors.find((c) => c.id === v)?.name ?? '—'
    if (name === 'EngineerId') return engineers.find((e) => e.id === v)?.name ?? '—'
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return date(v.slice(0, 10))
    return v
  }

  if (query.isLoading) return <Spinner />
  if (!query.data?.length) return <p className='text-sm text-muted-foreground'>{t('sites.noHistory')}</p>

  return (
    <ol className='divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card'>
      {query.data.map((h) => (
        <li key={h.id} className='flex gap-3 px-4 py-3'>
          <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground'>
            {(h.userName ?? t('history.system')).trim().charAt(0).toUpperCase()}
          </span>
          <div className='min-w-0 flex-1'>
            <div className='flex items-baseline justify-between gap-2'>
              <span className='truncate text-sm font-medium'>
                {t(`history.${h.action}`)}
                <span className='font-normal text-muted-foreground'> · {h.userName ?? t('history.system')}</span>
              </span>
              <span className='shrink-0 text-xs text-muted-foreground'>{dateTime(h.at)}</span>
            </div>
            {h.changes.length > 0 && (
              <ul className='mt-1.5 space-y-1 text-xs text-muted-foreground'>
                {h.changes.map((c) => (
                  <li key={c.field} className='flex flex-wrap items-center gap-x-1'>
                    <span>{field(c.field)}:</span>
                    <span dir='auto' className='line-through decoration-muted-foreground/40'>{value(c.field, c.from)}</span>
                    <ArrowRight className='inline size-3 rtl:-scale-x-100' />
                    <span dir='auto' className='font-medium text-foreground'>{value(c.field, c.to)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
