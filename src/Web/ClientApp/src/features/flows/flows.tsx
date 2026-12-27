import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Printer } from 'lucide-react'
import { toast } from '@/lib/toast'
import {
  CreateSiteCommand,
  EpoxySupply,
  PaymentAction,
  PaymentRequest,
  PaymentStatus,
  PaymentTrack,
  type SiteDto,
} from '@/web-api-client'
import { sitesApi } from '@/lib/api'
import { date, money, today } from '@/lib/format'
import { useContractors, useEngineers, useRefresh, useSite, useSites } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { useSaveFacts } from '@/features/sites/use-save-facts'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { NumberField } from '@/components/ui/number-field'
import { DateField } from '@/components/ui/date-field'
import { SuggestField } from '@/components/ui/suggest-field'
import { OptionSelect } from '@/components/option-select'
import { chequeRequestUrl } from '@/features/print/cheque-request'
import { approvalFacts, chequeShare, type FactKey, factsOfStep, journeyOf, partsDone, type WorkStep } from '@/features/sites/journey'
import { LetterPrompt } from '@/features/sites/letter-prompt'
import { type SiteFieldValues, siteFields, updateCommand } from '@/features/sites/site-fields'
import { FactInput } from './fact-fields'
import { factLabel, incomplete, pagesFor } from './facts'
import { fillFromProfile, modelSuggestions, profileOf, type ProfileFact } from '@/features/sites/device-profile'
import { missingFor, siteDocumentUrl } from '@/features/print/site-documents'
import { FlowDone, FlowFrame } from './flow-frame'
import { type Flow, suggestFor, useFlow } from './flow-store'

/** Shows the flow someone started, wherever they started it. Mounted once, in the layout. */
export function FlowHost() {
  const { flow, key, close, landOn, setLandOn } = useFlow()
  const sheet = useSiteSheet()
  // Opened only then: a sheet opening over the guide would close it.
  useEffect(() => {
    if (flow || !landOn) return
    setLandOn(undefined)
    void sheet.open(landOn)
  }, [flow, landOn, setLandOn, sheet])
  return (
    <Dialog open={!!flow} onOpenChange={(open) => !open && close()}>
      <DialogContent className='sm:max-w-md' onOpenAutoFocus={(e) => e.preventDefault()}>
        {flow && <FlowBody key={key} flow={flow} />}
      </DialogContent>
    </Dialog>
  )
}

function FlowBody({ flow }: { flow: Flow }) {
  switch (flow.kind) {
    case 'newSite':
      return <NewSiteFlow contractorId={flow.contractorId} />
    case 'cheque':
      return <WithSite id={flow.siteId}>{(site) => <ChequeFlow site={site} track={flow.track} stage={flow.stage} action={flow.action} />}</WithSite>
    case 'handover':
      return <WithSite id={flow.siteId}>{(site) => <HandoverFlow site={site} />}</WithSite>
    case 'dues':
      return <WithSite id={flow.siteId}>{(site) => <DuesFlow site={site} />}</WithSite>
    case 'duesCatchUp':
      return <DuesCatchUpFlow contracts={flow.contracts} />
    case 'facts':
      return <WithSite id={flow.siteId}>{(site) => <FactsFlow site={site} facts={flow.facts} />}</WithSite>
    case 'acInvoice':
      return <WithSite id={flow.siteId}>{(site) => <FactsFlow site={site} facts={['acUnits', 'acInvoiceNumber']} />}</WithSite>
    case 'step':
      return <WithSite id={flow.siteId}>{(site) => <FactsFlow site={site} facts={factsOfStep(site, flow.step)} step={flow.step} />}</WithSite>
  }
}

/** The site a flow works on. The flow keeps the site as it was loaded; saving puts the new one in the cache. */
function WithSite({ id, children }: { id: string; children: (site: SiteDto) => React.ReactNode }) {
  const { data } = useSite(id)
  const [site] = useState<SiteDto | undefined>(data)
  const current = site ?? data
  if (!current)
    return (
      <div className='grid grid-cols-1 gap-4'>
        <DialogTitle className='sr-only'>…</DialogTitle>
        <Skeleton className='h-8 w-2/3' />
        <Skeleton className='h-24 w-full rounded-xl' />
        <Skeleton className='h-12 w-full rounded-xl' />
      </div>
    )
  return <>{children(current)}</>
}

function usePayment(site: SiteDto, track: PaymentTrack) {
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

/** Site · contractor, the line that says which site a flow is about. */
function SiteLine({ site }: { site: SiteDto }) {
  return (
    <div className='flex items-center gap-3 rounded-xl bg-muted/60 px-4 py-3'>
      <Building2 className='size-5 shrink-0 text-muted-foreground' />
      <div className='min-w-0'>
        <div className='truncate text-sm font-medium'>{site.name}</div>
        <div className='truncate text-xs text-muted-foreground'>
          {site.contractorName}
          {site.contractNumber && (
            <>
              {site.contractorName && ' · '}
              <bdi dir='ltr'>{site.contractNumber}</bdi>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ——— New site: the site, its engineer and its device, on one screen ———

function NewSiteFlow({ contractorId: initialContractor }: { contractorId?: string }) {
  const { t } = useTranslation()
  const contractors = useContractors()
  const engineers = useEngineers()
  const sites = useSites().data ?? []
  const refresh = useRefresh()
  const setLandOn = useFlow((s) => s.setLandOn)
  const [name, setName] = useState('')
  const [engineerId, setEngineerId] = useState<string>()
  const [deviceModel, setDeviceModel] = useState('')
  // Asked for only when the site is added from a contractor's own page; otherwise one is named after the drawings.
  const [contractorId, setContractorId] = useState(initialContractor)

  const create = useMutation({
    mutationFn: () =>
      sitesApi.createSite(
        new CreateSiteCommand({
          name: name.trim(),
          contractorId,
          engineerId,
          deviceModel: deviceModel.trim() || undefined,
          acUnits: 0,
          leadGlass: 0,
          isDelivered: false,
          epoxySupply: EpoxySupply.None,
        })
      ),
    onSuccess: (site) => {
      refresh()
      setLandOn(site.id)
    },
  })

  if (create.isSuccess)
    return <FlowDone title={t('flow.newSite.created', { name: create.data.name })} detail={t('flow.newSite.createdHint')} next={suggestFor(create.data)} />

  return (
    <FlowFrame
      title={t('flow.newSite.title')}
      hint={t('flow.newSite.hint')}
      primary={{ label: t('flow.newSite.create'), disabled: !name.trim(), pending: create.isPending, onClick: () => create.mutate() }}
    >
      <Field>
        <FieldLabel htmlFor='new-site-name'>{t('sites.site')}</FieldLabel>
        <Input id='new-site-name' autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field>
        <FieldLabel htmlFor='new-site-engineer'>
          {t('sites.engineer')} <span className='font-normal text-muted-foreground'>({t('cheque.optional')})</span>
        </FieldLabel>
        <OptionSelect
          id='new-site-engineer'
          className='h-11 w-full'
          value={engineerId}
          onChange={setEngineerId}
          allLabel={t('common.none')}
          options={(engineers.data ?? []).filter((e) => e.isActive).map((e) => ({ value: e.id, label: e.name }))}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor='new-site-model'>
          {t('sites.deviceModel')} <span className='font-normal text-muted-foreground'>({t('cheque.optional')})</span>
        </FieldLabel>
        <SuggestField id='new-site-model' dir='ltr' className='rtl:text-right' value={deviceModel} onValueChange={setDeviceModel} suggestions={modelSuggestions(sites)} />
      </Field>
      {initialContractor && (
        <Field>
          <FieldLabel htmlFor='new-site-contractor'>{t('sites.contractor')}</FieldLabel>
          <OptionSelect
            id='new-site-contractor'
            className='h-11 w-full'
            value={contractorId}
            onChange={setContractorId}
            allLabel={t('flow.newSite.contractorLater')}
            options={(contractors.data ?? []).filter((c) => c.isActive || c.id === contractorId).map((c) => ({ value: c.id, label: c.name }))}
          />
        </Field>
      )}
    </FlowFrame>
  )
}

// ——— A cheque: request it (and print), or record it arrived ———

function ChequeFlow({ site, track, stage, action }: { site: SiteDto; track: PaymentTrack; stage: number; action: PaymentAction }) {
  const { t } = useTranslation()
  const payment = usePayment(site, track)
  const queryData = useSite(site.id).data
  const [at, setAt] = useState(0)
  const [on, setOn] = useState(today())
  const [number, setNumber] = useState('')
  const [done, setDone] = useState(false)
  const pay = action === PaymentAction.Pay
  const ac = track === PaymentTrack.AirConditioning
  const payments = ac ? site.acPayments : site.payments
  const p = payments.find((x) => x.stage === stage)
  const share = chequeShare(track, stage)
  const payee = ac ? (site.acSupplier ?? '') : site.contractorName
  const printUrl = chequeRequestUrl(site.id, stage, ac ? 'ac' : undefined)

  if (done) {
    const updated = queryData ?? site
    return pay ? (
      <FlowDone title={t('flow.cheque.paidDone', { stage: share })} detail={t('flow.cheque.paidDoneHint', { payee })} next={suggestFor(updated)} />
    ) : (
      <FlowDone title={t('flow.cheque.requestedDone', { stage: share })} detail={t('flow.cheque.requestedDoneHint')} next={suggestFor(updated)}>
        <Button asChild size='lg' className='h-12 w-full rounded-xl text-base'>
          <a href={printUrl} target='_blank' rel='noreferrer'>
            <Printer />
            {t('cheque.print')}
          </a>
        </Button>
      </FlowDone>
    )
  }

  const card = (
    <div className='rounded-2xl border bg-card p-4'>
      <div className='text-xs text-muted-foreground'>{t(ac ? 'flow.cheque.payeeAc' : 'flow.cheque.payee')}</div>
      <div className='font-medium'>{payee}</div>
      <div className='mt-3 flex items-baseline justify-between gap-3'>
        <div>
          <div className='text-xs text-muted-foreground'>{t('dashboard.tranche', { stage: share })}</div>
          <div className='text-3xl font-semibold tracking-tight tabular-nums'>{p?.amountKnown ? money(p.amount) : '—'}</div>
        </div>
        <div className='text-end text-xs text-muted-foreground'>{site.name}</div>
      </div>
      {!p?.amountKnown && <p className='mt-2 text-xs text-muted-foreground'>{t(!ac && stage === 60 ? 'flow.cheque.noAmount60' : 'flow.cheque.noAmount')}</p>}
    </div>
  )

  const submit = () =>
    payment.mutate({ stage, action, on, chequeNumber: pay ? number.trim() || undefined : undefined }, { onSuccess: () => setDone(true) })

  if (pay)
    return (
      <FlowFrame
        title={t('flow.cheque.payTitle', { stage: share })}
        hint={t('flow.cheque.payHint')}
        primary={{ label: t('flow.cheque.payConfirm'), pending: payment.isPending, disabled: !on, onClick: submit }}
      >
        {card}
        <Field>
          <FieldLabel id='cheque-on-label'>{t('flow.cheque.paidOn')}</FieldLabel>
          <DateField aria-labelledby='cheque-on-label' max={today()} value={on || null} onValueChange={(v) => setOn(v ?? '')} />
        </Field>
        <Field>
          <FieldLabel htmlFor='cheque-number'>
            {t('cheque.number')} <span className='font-normal text-muted-foreground'>({t('cheque.optional')})</span>
          </FieldLabel>
          <Input id='cheque-number' dir='ltr' className='rtl:text-right' inputMode='numeric' autoComplete='off' value={number} onChange={(e) => setNumber(e.target.value)} />
        </Field>
      </FlowFrame>
    )

  if (at === 0)
    return (
      <FlowFrame title={t('flow.cheque.requestTitle', { stage: share })} hint={t('flow.cheque.requestHint')} at={0} of={2} primary={{ label: t('flow.next'), onClick: () => setAt(1) }}>
        {card}
      </FlowFrame>
    )

  return (
    <FlowFrame
      title={t('flow.cheque.requestDateTitle')}
      hint={t('flow.cheque.requestDateHint')}
      at={1}
      of={2}
      onBack={() => setAt(0)}
      primary={{ label: t('flow.cheque.requestConfirm'), pending: payment.isPending, disabled: !on, onClick: submit }}
    >
      <Field>
        <FieldLabel id='cheque-on-label'>{t('cheque.date')}</FieldLabel>
        <DateField aria-labelledby='cheque-on-label' max={today()} value={on || null} onValueChange={(v) => setOn(v ?? '')} />
      </Field>
    </FlowFrame>
  )
}

// ——— Hand-over: one question ———

/** The usual reasons a site waits to be handed over; anything else is written in. */
const holdReasons = ['installation', 'ac', 'civil', 'client', 'papers'] as const

function HandoverFlow({ site }: { site: SiteDto }) {
  const { t } = useTranslation()
  const { close } = useFlow()
  const save = useSaveFacts(site)
  const [why, setWhy] = useState(false)
  const [on, setOn] = useState(today())
  const sites = useSites().data ?? []
  // What sites with this model usually get, until the user says.
  const [typed, setTyped] = useState<number | null>()
  const warranty = typed !== undefined ? typed : (site.warrantyMonths ?? profileOf(site.deviceModel, sites, site.id)?.warrantyMonths ?? null)
  const [reason, setReason] = useState(site.handoverHold ?? '')
  const said = (r: (typeof holdReasons)[number]) => t(`flow.handover.reasons.${r}`)

  if (save.isSuccess && save.variables?.isDelivered)
    return <FlowDone title={t('flow.handover.done')} detail={t('flow.handover.doneHint')} next={suggestFor(save.data)} />

  // Not yet: why. The answer shows on Today until the site is handed over.
  if (why)
    return (
      <FlowFrame
        title={t('flow.handover.whyTitle')}
        hint={t('flow.handover.whyHint')}
        onBack={() => setWhy(false)}
        primary={{
          label: t('common.save'),
          disabled: !reason.trim(),
          pending: save.isPending,
          onClick: () =>
            save.mutate({ handoverHold: reason.trim() }, {
              onSuccess: () => {
                toast.success(t('flow.handover.whySaved'))
                close()
              },
            }),
        }}
      >
        <div className='flex flex-wrap gap-2'>
          {holdReasons.map((r) => (
            <button
              key={r}
              type='button'
              onClick={() => setReason(said(r))}
              className={cn(
                'rounded-full border px-3.5 py-2 text-sm transition-colors',
                reason === said(r) ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
              )}
            >
              {said(r)}
            </button>
          ))}
        </div>
        <Field>
          <FieldLabel htmlFor='hold-reason'>{t('flow.handover.other')}</FieldLabel>
          <Input id='hold-reason' autoComplete='off' maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </FlowFrame>
    )

  return (
    <FlowFrame
      title={t('flow.handover.title', { name: site.name })}
      hint={site.handoverHold ? t('flow.handover.lastReason', { reason: site.handoverHold }) : t('flow.handover.hint')}
      primary={{ label: t('flow.handover.yes'), pending: save.isPending, disabled: !on, onClick: () => save.mutate({ isDelivered: true, deliveredOn: on, installedOn: site.installedOn || on, warrantyMonths: warranty ?? undefined }) }}
      secondary={
        <Button type='button' variant='ghost' className='w-full' onClick={() => setWhy(true)}>
          {t('flow.handover.notYet')}
        </Button>
      }
    >
      <SiteLine site={site} />
      <Field>
        {/* One day for both, unless the site recorded its installation before the two became one. */}
        <FieldLabel id='delivered-on-label'>{t(site.installedOn ? 'sites.deliveredOn' : 'sites.installedOn')}</FieldLabel>
        <DateField aria-labelledby='delivered-on-label' max={today()} value={on || null} onValueChange={(v) => setOn(v ?? '')} />
        <FieldDescription>{t('flow.handover.onHint')}</FieldDescription>
      </Field>
      {!site.warrantyMonths && (
        <Field>
          <FieldLabel htmlFor='handover-warranty'>{t('sites.warrantyMonths')}</FieldLabel>
          <NumberField id='handover-warranty' min={1} max={240} step={1} value={warranty} onValueChange={setTyped} />
          <FieldDescription>{t('flow.handover.warrantyHint')}</FieldDescription>
        </Field>
      )}
    </FlowFrame>
  )
}

// ——— Contract dues: once per contract, for all its sites ———

function DuesFlow({ site }: { site: SiteDto }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const sites = useSites()
  const save = useSaveFacts(site)
  const [on, setOn] = useState(today())
  const onContract = site.contractNumber ? (sites.data ?? []).filter((s) => s.contractNumber === site.contractNumber) : [site]
  const list = onContract.length ? onContract : [site]

  if (save.isSuccess) {
    // The sites whose 100% cheque can now be requested, from the refreshed list.
    const due = list.filter((s) => {
      const p = s.payments.find((x) => x.stage === 100)
      return p?.status === PaymentStatus.NotRequested && s.payments.every((x) => x.stage === 100 || x.status === PaymentStatus.Paid)
    })
    return (
      <FlowDone title={t('flow.dues.done')} detail={t('flow.dues.doneHint', { count: list.length, date: date(on) })}>
        {due.length > 0 && (
          <div className='rounded-2xl border bg-muted/40 p-2'>
            <div className='px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground'>{t('flow.dues.nowDue')}</div>
            <ul className='grid grid-cols-1 gap-1'>
              {due.map((s) => (
                <li key={s.id}>
                  <button
                    type='button'
                    className='flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-background'
                    onClick={() => start({ kind: 'cheque', siteId: s.id, track: PaymentTrack.Contractor, stage: 100, action: PaymentAction.Request })}
                  >
                    <span className='min-w-0 truncate text-sm font-medium'>{s.name}</span>
                    <span className='shrink-0 text-sm text-primary'>{t('flow.start.cheque', { stage: 100 })}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </FlowDone>
    )
  }

  return (
    <FlowFrame
      title={site.contractNumber ? t('flow.dues.title', { contract: site.contractNumber }) : t('flow.dues.titleSite', { name: site.name })}
      hint={t('flow.dues.hint')}
      primary={{ label: t('flow.dues.confirm'), pending: save.isPending, disabled: !on, onClick: () => save.mutate({ fundsReceivedOn: on }) }}
    >
      <Field>
        <FieldLabel id='dues-on-label'>{t('flow.dues.on')}</FieldLabel>
        <DateField aria-labelledby='dues-on-label' max={today()} value={on || null} onValueChange={(v) => setOn(v ?? '')} />
      </Field>
      {list.length > 1 && (
        <div>
          <div className='mb-2 text-xs font-medium text-muted-foreground'>{t('flow.dues.sites', { count: list.length })}</div>
          <ul className='divide-y rounded-xl border text-sm'>
            {list.map((s) => (
              <li key={s.id} className='flex items-center justify-between gap-3 px-3 py-2'>
                <span className='truncate'>{s.name}</span>
                <span className='shrink-0 text-xs text-muted-foreground'>{s.contractorName}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {list.length === 1 && <SiteLine site={site} />}
    </FlowFrame>
  )
}

// ——— Contract dues, caught up: many contracts on one screen ———

type Contract = Extract<Flow, { kind: 'duesCatchUp' }>['contracts'][number]

/**
 * The contracts whose dues were never recorded, ticked off together: each one that arrived gets
 * its day, and the rest stay on Today. The day is saved on one site of the contract and the server
 * copies it to the others.
 */
function DuesCatchUpFlow({ contracts }: { contracts: Contract[] }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  // The day each ticked contract's dues arrived, by the site it is saved on.
  const [arrived, setArrived] = useState<Record<string, string>>({})
  const ticked = contracts.filter((c) => arrived[c.siteId] !== undefined)

  const save = useMutation({
    mutationFn: async () => {
      for (const c of ticked) {
        const site = await sitesApi.getSite(c.siteId)
        await sitesApi.updateSite(site.id, updateCommand(site, { fundsReceivedOn: arrived[c.siteId] }))
      }
      return ticked.reduce((n, c) => n + c.count, 0)
    },
    onSettled: () => refresh(),
  })

  if (save.isSuccess)
    return (
      <FlowDone
        title={t('flow.catchUp.done', { count: ticked.length })}
        detail={t('flow.catchUp.doneHint', { count: save.data })}
      />
    )

  const toggle = (c: Contract, on: boolean) =>
    setArrived((a) => {
      const next = { ...a }
      if (on) next[c.siteId] = today()
      else delete next[c.siteId]
      return next
    })

  return (
    <FlowFrame
      title={t('flow.catchUp.title', { count: contracts.length })}
      hint={t('flow.catchUp.hint')}
      primary={{
        label: ticked.length ? t('flow.catchUp.confirm', { count: ticked.length }) : t('flow.catchUp.none'),
        disabled: ticked.length === 0 || ticked.some((c) => !arrived[c.siteId]),
        pending: save.isPending,
        onClick: () => save.mutate(),
      }}
    >
      <ul className='divide-y rounded-2xl border'>
        {contracts.map((c) => {
          const on = arrived[c.siteId] !== undefined
          return (
            <li key={c.siteId} className={cn('px-3 py-3 transition-colors', on && 'bg-muted/40')}>
              <label className='flex cursor-pointer items-center gap-3'>
                <Checkbox checked={on} onCheckedChange={(v) => toggle(c, v === true)} className='size-5' />
                <span className='min-w-0 flex-1'>
                  <span className='block truncate text-sm font-medium'>
                    {c.contractNumber ? <bdi dir='ltr'>{c.contractNumber}</bdi> : c.siteName}
                  </span>
                  <span className='block truncate text-xs text-muted-foreground'>
                    {c.count > 1 ? t('flow.catchUp.sites', { count: c.count }) : c.siteName}
                  </span>
                </span>
              </label>
              {on && (
                <div className='mt-2 ps-8 animate-in fade-in-0 slide-in-from-top-1'>
                  <DateField
                    aria-label={t('flow.dues.on')}
                    max={today()}
                    value={arrived[c.siteId] || null}
                    onValueChange={(v) => setArrived((a) => ({ ...a, [c.siteId]: v ?? '' }))}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </FlowFrame>
  )
}

// ——— Facts: only what is asked, a small group per screen ———

function FactsFlow({ site, facts: asked, step }: { site: SiteDto; facts: FactKey[]; step?: WorkStep }) {
  const { t } = useTranslation()
  const save = useSaveFacts(site)
  const close = useFlow((s) => s.close)
  // An unaccepted air conditioning needs its reason, so the notes come with the answer.
  const [facts] = useState<FactKey[]>(() => (asked.includes('acCondition') && !asked.includes('inspectionNotes') ? [...asked, 'inspectionNotes'] : asked))
  const [at, setAt] = useState(0)
  const sites = useSites().data ?? []
  const [values, setValues] = useState<SiteFieldValues>(() => ({
    ...siteFields(site),
    // What sites with this model usually get, until the user says.
    ...(facts.includes('warrantyMonths') && !site.warrantyMonths ? { warrantyMonths: profileOf(site.deviceModel, sites, site.id)?.warrantyMonths } : {}),
    // The inspection is usually recorded on its day.
    ...(facts.includes('inspectedOn') && !site.inspectedOn ? { inspectedOn: today() } : {}),
  }))
  // The site is marked finished last, once every other part of the preparation is there.
  const pages = pagesFor(facts).filter((p) => p[0] !== 'siteFinishedOn' || !!site.siteFinishedOn || partsDone(values, site.needsAc))
  // The specs the chosen model filled in, so that choosing another model swaps them.
  const [filled, setFilled] = useState<Set<ProfileFact>>(new Set())
  const set = (patch: Partial<SiteFieldValues>) => {
    if ('deviceModel' in patch && patch.deviceModel !== values.deviceModel) {
      const fill = fillFromProfile({ ...values, ...patch }, profileOf(patch.deviceModel, sites, site.id), filled)
      setFilled(fill.filled)
      patch = { ...patch, ...fill.patch }
    }
    setValues((v) => ({ ...v, ...patch }))
  }
  // What choosing the model filled in, and where it was learned.
  const learnedFrom = profileOf(values.deviceModel, sites, site.id)?.learnedFrom ?? 0
  const modelNote = filled.size
    ? `${t('flow.facts.modelFilled', { what: [...filled].map((f) => `${t(factLabel[f])} ${values[f]}`).join(' · ') })} ${
        learnedFrom ? t('flow.facts.modelLearned', { count: learnedFrom }) : t('flow.facts.modelCatalogue')
      }`
    : undefined

  // One item put right needs no screen of its own to say so, unless it opened the next step.
  const opened = (updated: SiteDto) => JSON.stringify(suggestFor(updated)) !== JSON.stringify(suggestFor(site))

  // Epoxy from our stores: its request is printed from here, as soon as the quantity is in.
  const issues = (updated: SiteDto) => facts.includes('epoxy') && missingFor('store-issue', updated).length === 0

  if (save.isSuccess) {
    const next = suggestFor(save.data)
    // A step saved in part is not asked for again at once: it stays on Today.
    const partly = next?.kind === 'step' && next.step === step
    const done = step && !partly
    const missing = journeyOf(save.data).find((s) => s.key === step)?.missing ?? []
    // Either approval is enough, so the two are named as one.
    const lacking = [...new Set(missing.map((f) => t(approvalFacts.includes(f) ? 'drawings.approval' : factLabel[f])))]
    return (
      <FlowDone
        title={t(done ? `flow.stepDone.${step}` : 'flow.facts.done')}
        detail={partly ? t('flow.stepDone.partly', { what: lacking.join(t('flow.comma')) }) : t('flow.facts.doneHint')}
        next={partly ? undefined : next}
      >
        {step === 'inspection' && <LetterPrompt site={save.data} canEdit />}
        {issues(save.data) && (
          <Button asChild size='lg' className='h-12 w-full rounded-xl text-base'>
            <a href={siteDocumentUrl(site.id, 'store-issue')} target='_blank' rel='noreferrer'>
              <Printer />
              {t('documents.store-issue')}
            </a>
          </Button>
        )}
      </FlowDone>
    )
  }

  const last = at === pages.length - 1
  const page = pages[at] ?? []
  return (
    <FlowFrame
      title={t(`flow.facts.group.${page[0]}`)}
      hint={site.name}
      at={at}
      of={pages.length}
      onBack={at > 0 ? () => setAt(at - 1) : undefined}
      primary={{
        label: last ? t('common.save') : t('flow.next'),
        pending: save.isPending,
        disabled: page.some((f) => incomplete(f, values)),
        onClick: () => (last ? save.mutate(
                { ...values, acUnits: values.acUnits ?? 0, leadGlass: values.leadGlass ?? 0 },
                {
                  onSuccess: (updated) => {
                    if (step || opened(updated) || issues(updated)) return
                    toast.success(t('flow.facts.done'))
                    close()
                  },
                }
              ) : setAt(at + 1)),
      }}
    >
      {page.map((fact) => (
        <FactInput key={fact} fact={fact} values={values} set={set} models={modelSuggestions(sites)} modelNote={modelNote} />
      ))}
    </FlowFrame>
  )
}
