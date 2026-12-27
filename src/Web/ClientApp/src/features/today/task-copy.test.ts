import { describe, expect, it } from 'vitest'
import { PaymentAction, PaymentTrack, TaskKind, TaskUrgency, type TodayTask } from '@/web-api-client'
import ar from '@/locales/ar.json'
import en from '@/locales/en.json'
import { taskCopy } from './task-copy'

const task = (over: Partial<TodayTask>) =>
  ({ urgency: TaskUrgency.Now, track: PaymentTrack.Contractor, siteId: 'site-1', siteName: 'موقع', ...over }) as TodayTask

describe('taskCopy', () => {
  it('requests a due cheque, saying why from the stage', () => {
    const copy = taskCopy(task({ kind: TaskKind.RequestCheque, stage: 80 }), 30)
    expect(copy.title.key).toBe('task.RequestCheque.contractor')
    expect(copy.why.key).toBe('task.RequestCheque.why.contractor80')
    expect(copy.action).toMatchObject({ flow: { kind: 'cheque', siteId: 'site-1', stage: 80, action: PaymentAction.Request } })
  })

  it('speaks of the A/C supplier on its own track', () => {
    const copy = taskCopy(task({ kind: TaskKind.RequestCheque, stage: 90, track: PaymentTrack.AirConditioning, amount: 45000 }), 30)
    expect(copy.title.key).toBe('task.RequestCheque.ac')
    expect(copy.why.key).toBe('task.RequestCheque.why.ac90')
  })

  it('asks for the A/C invoice first when its cheque has no amount', () => {
    const copy = taskCopy(task({ kind: TaskKind.RequestCheque, stage: 90, track: PaymentTrack.AirConditioning }), 30)
    expect(copy.title.key).toBe('task.AcInvoice.title')
    expect(copy.action).toMatchObject({ flow: { kind: 'acInvoice', siteId: 'site-1' } })
  })

  it('shows an overdue cheque as a problem, with the limit it passed, and records it arrived', () => {
    const copy = taskCopy(task({ kind: TaskKind.ChequeOverdue, stage: 60, days: 45 }), 30)
    expect(copy.tone).toBe('problem')
    expect(copy.why.values).toMatchObject({ days: 45, limit: 30 })
    expect(copy.action).toMatchObject({ flow: { kind: 'cheque', action: PaymentAction.Pay } })
  })

  it('sends epoxy supplier cheques to the epoxy page', () => {
    const copy = taskCopy(task({ kind: TaskKind.ChequeWaiting, siteId: undefined, receiptId: 'r-1' }), 30)
    expect(copy.title.key).toBe('task.ChequeWaiting.epoxy')
    expect(copy.action).toMatchObject({ to: '/epoxy' })
  })

  it('asks about the contract dues once for the contract', () => {
    const copy = taskCopy(task({ kind: TaskKind.RecordFunds, contractNumber: '53', count: 3, siteName: undefined }), 30)
    expect(copy.title.key).toBe('task.RecordFunds.title')
    expect(copy.action).toMatchObject({ flow: { kind: 'dues', siteId: 'site-1' } })
  })

  it('only fills in the facts a task is about', () => {
    expect(taskCopy(task({ kind: TaskKind.MissingInvoice }), 30).action).toMatchObject({ flow: { kind: 'facts', facts: ['finalInvoice', 'invoiceNumber'] } })
    expect(taskCopy(task({ kind: TaskKind.RecordAcInstall, stage: 90 }), 30).action).toMatchObject({ flow: { kind: 'facts', facts: ['acInstalledOn'] } })
  })

  it('leaves what is only coming up without a button', () => {
    expect(taskCopy(task({ kind: TaskKind.Stage90Soon, urgency: TaskUrgency.Soon }), 30).action).toBeUndefined()
  })

  it('opens the step a site has reached', () => {
    const step = (kind: TaskKind) => taskCopy(task({ kind }), 30).action
    expect(step(TaskKind.RecordInspection)).toMatchObject({ flow: { kind: 'step', step: 'inspection' } })
    expect(step(TaskKind.FinishDrawings)).toMatchObject({ flow: { kind: 'step', step: 'drawings' } })
    expect(step(TaskKind.RecordContractor)).toMatchObject({ flow: { kind: 'step', step: 'contract' } })
    expect(step(TaskKind.FinishPreparation)).toMatchObject({ flow: { kind: 'step', step: 'preparation' } })
    expect(step(TaskKind.RecordEntry)).toMatchObject({ flow: { kind: 'step', step: 'entry' } })
    expect(step(TaskKind.RecordInstallation)).toMatchObject({ flow: { kind: 'step', step: 'installation' } })
  })

  // A missing text shows its key on screen.
  it('has its words in both languages, for every kind', () => {
    const at = (obj: unknown, path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj)
    const said = (locale: unknown, key: string) => at(locale, key) ?? at(locale, `${key}_other`)
    for (const kind of Object.values(TaskKind))
      for (const track of Object.values(PaymentTrack))
        for (const [urgency, amount] of Object.values(TaskUrgency).flatMap((u) => [[u, undefined], [u, 1]] as const)) {
          const stage = track === PaymentTrack.AirConditioning ? 100 : 90
          const copy = taskCopy(task({ kind, track, urgency, stage, amount }), 30)
          for (const key of [copy.title.key, copy.why.key, copy.action?.label.key ?? copy.title.key])
            for (const locale of [ar, en]) expect(said(locale, key), key).toBeTypeOf('string')
        }
  })
})
