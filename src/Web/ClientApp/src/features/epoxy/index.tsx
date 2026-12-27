import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery } from '@tanstack/react-query'
import { FileText, Plus, Printer, Trash2, Undo2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import {
  AddEpoxyReceiptCommand,
  EpoxyInvoiceRequest,
  EpoxyPaymentRequest,
  type EpoxyReceiptDto,
  PaymentAction,
  PaymentStatus,
} from '@/web-api-client'
import { epoxyApi } from '@/lib/api'
import { date, money, quantity, today } from '@/lib/format'
import { useRefresh } from '@/lib/queries'
import { epoxyTone } from '@/lib/tone'
import { useCanEdit, useIsAdmin } from '@/stores/auth-store'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { WithInfo } from '@/components/info-tip'
import { Input } from '@/components/ui/input'
import { DateField } from '@/components/ui/date-field'
import { NumberField } from '@/components/ui/number-field'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Main } from '@/components/layout/main'
import { PageHeader, StatCard } from '@/components/page'
import { StatusBadge } from '@/components/status-badge'
import { epoxyChequeUrl } from '@/features/print/cheque-request'

export function Epoxy() {
  const { t } = useTranslation()
  const canEdit = useCanEdit()
  const isAdmin = useIsAdmin()
  const refresh = useRefresh()
  const sheet = useSiteSheet()
  const [adding, setAdding] = useState(false)
  const [invoicing, setInvoicing] = useState<EpoxyReceiptDto>()
  const [acting, setActing] = useState<Acting>()
  const { data, isLoading } = useQuery({ queryKey: ['epoxy'], queryFn: () => epoxyApi.getEpoxy() })
  const s = data?.summary
  const unit = s?.unit ?? ''

  const remove = useMutation({
    mutationFn: (id: string) => epoxyApi.deleteEpoxyReceipt(id),
    onSuccess: () => refresh(),
  })

  return (
    <Main>
      <PageHeader
        title={s?.itemName ?? t('nav.epoxy')}
        actions={
          canEdit && (
            <Button onClick={() => setAdding(true)}>
              <Plus />
              {t('epoxy.receive')}
            </Button>
          )
        }
      />

      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard loading={isLoading} label={t('epoxy.received')} value={s && `${quantity(s.received)} ${unit}`} />
        <StatCard loading={isLoading} label={t('epoxy.used')} value={s && `${quantity(s.used)} ${unit}`} />
        <StatCard loading={isLoading} label={t('epoxy.balance')} value={s && `${quantity(s.balance)} ${unit}`} />
        <Card className='gap-2'>
          <CardHeader>
            <div className='text-sm text-muted-foreground'>{t('epoxy.state')}</div>
            <div>{s && <StatusBadge tone={epoxyTone(s.state)}>{t(`epoxyState.${s.state}`)}</StatusBadge>}</div>
          </CardHeader>
        </Card>
      </div>

      {isLoading || !data ? (
        <Skeleton className='h-80' />
      ) : (
        <div className='grid gap-4 lg:grid-cols-2'>
          <Card>
            <CardHeader>
              <CardTitle className='text-base'>{t('epoxy.receipts')}</CardTitle>
            </CardHeader>
            <CardContent className='px-2'>
              {data.receipts.length === 0 ? (
                <p className='px-4 py-6 text-sm text-muted-foreground'>{t('epoxy.noReceipts')}</p>
              ) : (
                <ul className='divide-y'>
                  {data.receipts.map((r) => (
                    <li key={r.id} className='space-y-2 px-3 py-2.5'>
                      <div className='flex items-center gap-3'>
                        <div className='min-w-0 flex-1'>
                          <div className='font-medium tabular-nums'>
                            {quantity(r.quantity)} {unit}
                            {r.supplier && <span className='font-normal text-muted-foreground'> · {r.supplier}</span>}
                          </div>
                          <div className='truncate text-xs text-muted-foreground'>
                            {[date(r.date), r.note, r.createdBy].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {canEdit && r.quantity > 0 && (
                          <Button variant='ghost' size='icon' aria-label={t('epoxy.invoice')} onClick={() => setInvoicing(r)}>
                            <FileText />
                          </Button>
                        )}
                        {isAdmin && (
                          <Button variant='ghost' size='icon' aria-label={t('common.delete')} disabled={remove.isPending} onClick={() => remove.mutate(r.id)}>
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                      {r.supplier && <ReceiptCheque receipt={r} canEdit={canEdit} onAct={setActing} />}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className='text-base'>{t('epoxy.onUsSites')}</CardTitle>
              <CardAction className='text-sm text-muted-foreground'>{data.sites.length}</CardAction>
            </CardHeader>
            <CardContent className='px-2'>
              <ul className='divide-y'>
                {data.sites.map((site) => (
                  <li key={site.id}>
                    <button
                      type='button'
                      onClick={() => sheet.open(site.id)}
                      className='flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-start hover:bg-muted/60'
                    >
                      <div className='min-w-0 flex-1'>
                        <div className='truncate font-medium'>{site.name}</div>
                        <div className='truncate text-xs text-muted-foreground'>
                          {[site.contractorName, site.engineerName].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      {site.quantity == null ? (
                        <StatusBadge tone='attention'>{t('alert.EpoxyQuantityMissing')}</StatusBadge>
                      ) : (
                        <span className='tabular-nums'>
                          {quantity(site.quantity)} {unit}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {adding && <ReceiptForm unit={unit} onClose={() => setAdding(false)} />}
      {invoicing && <InvoiceForm receipt={invoicing} onClose={() => setInvoicing(undefined)} />}
      {acting && <ChequeForm receipt={acting.receipt} action={acting.action} onClose={() => setActing(undefined)} />}
    </Main>
  )
}

function ReceiptForm({ unit, onClose }: { unit: string; onClose: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const [day, setDay] = useState(today())
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [supplier, setSupplier] = useState('')
  const [invoice, setInvoice] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const correction = Number(qty) < 0

  const save = useMutation({
    mutationFn: () =>
      epoxyApi.addEpoxyReceipt(
        new AddEpoxyReceiptCommand({
          date: day,
          quantity: Number(qty),
          note: note || undefined,
          supplier: correction ? undefined : supplier || undefined,
          invoiceNumber: correction ? undefined : invoice || undefined,
          amount: correction ? undefined : (amount ?? undefined),
        })
      ),
    onSuccess: () => {
      refresh()
      toast.success(t('common.saved'))
      onClose()
    },
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>{t('epoxy.receive')}</DialogTitle>
        </DialogHeader>
        <form
          id='receipt-form'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FieldGroup className='gap-4'>
            <Field>
              <WithInfo info={t('epoxy.negativeHint')}>
                <FieldLabel htmlFor='r-qty'>
                  {t('epoxy.quantity')} ({unit})
                </FieldLabel>
              </WithInfo>
              <NumberField id='r-qty' step={0.001} required autoFocus value={qty.trim() === '' ? null : Number(qty)} onValueChange={(v) => setQty(v == null ? '' : String(v))} />
            </Field>
            <Field>
              <FieldLabel id='r-date-label'>{t('common.date')}</FieldLabel>
              <DateField aria-labelledby='r-date-label' required value={day || null} onValueChange={(v) => setDay(v ?? '')} />
            </Field>
            {!correction && <SupplierFields supplier={supplier} invoice={invoice} amount={amount} onSupplier={setSupplier} onInvoice={setInvoice} onAmount={setAmount} />}
            <Field>
              <FieldLabel htmlFor='r-note'>{t('sites.notes')}</FieldLabel>
              <Input id='r-note' value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' form='receipt-form' disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Acting = { receipt: EpoxyReceiptDto; action: PaymentAction }

/** The supplier's one cheque for a delivery, due as soon as the epoxy is in the stores. */
function ReceiptCheque({ receipt: r, canEdit, onAct }: { receipt: EpoxyReceiptDto; canEdit: boolean; onAct: (a: Acting) => void }) {
  const { t } = useTranslation()
  const paid = r.paymentStatus === PaymentStatus.Paid
  const requested = r.paymentStatus === PaymentStatus.Requested
  return (
    <div className='flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs'>
      <span className='font-medium'>{t('epoxy.cheque')}</span>
      {r.amount != null && <span className='tabular-nums'>{money(r.amount)}</span>}
      <span className='text-muted-foreground'>
        {paid
          ? [t('cheque.paidOn', { date: date(r.paidOn) }), r.chequeNumber && t('cheque.number_short', { number: r.chequeNumber })].filter(Boolean).join(' · ')
          : requested
            ? t('cheque.requestedOn', { date: date(r.requestedOn) })
            : t('cheque.dueNow')}
      </span>
      <span className='ms-auto flex gap-1'>
        {(requested || paid) && (
          <Button asChild variant='ghost' size='icon' className='size-8' aria-label={t('cheque.print')}>
            <a href={epoxyChequeUrl(r.id)} target='_blank' rel='noreferrer'>
              <Printer />
            </a>
          </Button>
        )}
        {canEdit && !paid && !requested && (
          <Button size='sm' variant='outline' onClick={() => onAct({ receipt: r, action: PaymentAction.Request })}>
            {t('cheque.request')}
          </Button>
        )}
        {canEdit && !paid && (
          <Button size='sm' variant={requested ? 'default' : 'ghost'} onClick={() => onAct({ receipt: r, action: PaymentAction.Pay })}>
            {requested ? t('cheque.pay') : t('cheque.payDirect')}
          </Button>
        )}
        {canEdit && (requested || paid) && (
          <Button size='icon' className='size-8' variant='ghost' aria-label={t('cheque.undo')} onClick={() => onAct({ receipt: r, action: PaymentAction.Undo })}>
            <Undo2 />
          </Button>
        )}
      </span>
    </div>
  )
}

function SupplierFields(props: {
  supplier: string
  invoice: string
  amount: number | null
  onSupplier: (v: string) => void
  onInvoice: (v: string) => void
  onAmount: (v: number | null) => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <Field>
        <WithInfo info={t('epoxy.supplierHint')}><FieldLabel htmlFor='r-supplier'>{t('epoxy.supplier')}</FieldLabel></WithInfo>
        <Input id='r-supplier' value={props.supplier} onChange={(e) => props.onSupplier(e.target.value)} />
      </Field>
      <div className='grid gap-4 sm:grid-cols-2'>
        <Field>
          <FieldLabel htmlFor='r-invoice'>{t('sites.invoiceNumber')}</FieldLabel>
          <Input id='r-invoice' dir='ltr' className='rtl:text-right' value={props.invoice} onChange={(e) => props.onInvoice(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor='r-amount'>{t('epoxy.amount')}</FieldLabel>
          <NumberField id='r-amount' min={0} step={0.01} value={props.amount} onValueChange={props.onAmount} />
        </Field>
      </div>
    </>
  )
}

/** The supplier and its invoice, often entered after the epoxy arrives. */
function InvoiceForm({ receipt, onClose }: { receipt: EpoxyReceiptDto; onClose: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const [supplier, setSupplier] = useState(receipt.supplier ?? '')
  const [invoice, setInvoice] = useState(receipt.invoiceNumber ?? '')
  const [amount, setAmount] = useState<number | null>(receipt.amount ?? null)

  const save = useMutation({
    mutationFn: () =>
      epoxyApi.updateEpoxyInvoice(
        receipt.id,
        new EpoxyInvoiceRequest({ supplier: supplier || undefined, invoiceNumber: invoice || undefined, amount: amount ?? undefined })
      ),
    onSuccess: () => {
      refresh()
      toast.success(t('common.saved'))
      onClose()
    },
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>{t('epoxy.invoice')}</DialogTitle>
          <DialogDescription>
            {quantity(receipt.quantity)} · {date(receipt.date)}
          </DialogDescription>
        </DialogHeader>
        <form
          id='invoice-form'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FieldGroup className='gap-4'>
            <SupplierFields supplier={supplier} invoice={invoice} amount={amount} onSupplier={setSupplier} onInvoice={setInvoice} onAmount={setAmount} />
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' form='invoice-form' disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Request, pay or undo the supplier's cheque for one delivery. */
function ChequeForm({ receipt, action, onClose }: { receipt: EpoxyReceiptDto; action: PaymentAction; onClose: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const [on, setOn] = useState(today())
  const [number, setNumber] = useState('')
  const pay = action === PaymentAction.Pay
  const undo = action === PaymentAction.Undo

  const save = useMutation({
    mutationFn: () =>
      epoxyApi.updateEpoxyPayment(
        receipt.id,
        new EpoxyPaymentRequest({ action, on: undo ? undefined : on, chequeNumber: pay ? number || undefined : undefined })
      ),
    onSuccess: () => {
      refresh()
      if (undo) toast.success(t('cheque.undone'))
      else if (pay) toast.success(t('cheque.paid'))
      else
        toast.success(t('cheque.requested'), {
          action: { label: t('cheque.print'), onClick: () => window.open(epoxyChequeUrl(receipt.id), '_blank') },
        })
      onClose()
    },
  })

  const title = undo ? t('cheque.undo') : pay ? t('epoxy.payTitle') : t('epoxy.requestTitle')
  const hint = undo
    ? receipt.paymentStatus === PaymentStatus.Paid
      ? t('cheque.undoPaid')
      : t('cheque.undoRequested')
    : pay
      ? t('cheque.payHint')
      : t('cheque.requestHint')

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <form
          className='grid gap-5'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {/* Undoing says what it undoes; the other two say it all in their title. */}
            <DialogDescription className={undo ? undefined : 'sr-only'}>{hint}</DialogDescription>
          </DialogHeader>
          {receipt.amount != null && (
            <div className='rounded-xl bg-muted/60 px-4 py-3'>
              <div className='text-xs text-muted-foreground'>{receipt.supplier}</div>
              <div className='text-2xl font-semibold tabular-nums'>{money(receipt.amount)}</div>
            </div>
          )}
          {!undo && (
            <FieldGroup>
              <Field>
                <FieldLabel id='epoxy-cheque-on-label'>{t('cheque.date')}</FieldLabel>
                <DateField aria-labelledby='epoxy-cheque-on-label' required min={receipt.date} max={today()} value={on || null} onValueChange={(v) => setOn(v ?? '')} />
              </Field>
              {pay && (
                <Field>
                  <FieldLabel htmlFor='epoxy-cheque-number'>
                    {t('cheque.number')} <span className='font-normal text-muted-foreground'>({t('cheque.optional')})</span>
                  </FieldLabel>
                  <Input id='epoxy-cheque-number' dir='ltr' className='rtl:text-right' autoComplete='off' value={number} onChange={(e) => setNumber(e.target.value)} />
                </Field>
              )}
            </FieldGroup>
          )}
          <DialogFooter>
            <Button type='button' variant='outline' onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type='submit' variant={undo ? 'destructive' : 'default'} disabled={save.isPending || (!undo && !on)}>
              {save.isPending && <Spinner />}
              {undo ? t('cheque.undo') : pay ? t('cheque.pay') : t('cheque.request')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
