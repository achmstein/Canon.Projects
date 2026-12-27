import {
  AlarmClock,
  Banknote,
  ClipboardCheck,
  DraftingCompass,
  HardHat,
  MonitorCog,
  CalendarClock,
  FileText,
  FlaskConical,
  Hourglass,
  KeyRound,
  Landmark,
  type LucideIcon,
  PackageOpen,
  Signature,
  Snowflake,
  TrendingDown,
} from 'lucide-react'
import { PaymentAction, PaymentTrack, TaskKind, TaskUrgency, type TodayTask } from '@/web-api-client'
import { type Tone } from '@/lib/tone'
import { type Flow } from '@/features/flows/flow-store'
import { chequeShare } from '@/features/sites/journey'

/** A translation key and the values it takes. */
export type Text = { key: string; values?: Record<string, string | number | undefined> }

/** What the user does about a task: a flow, or a page to go to. */
export type TaskAction = { label: Text } & ({ flow: Flow } | { to: '/epoxy' })

export type TaskCopy = {
  icon: LucideIcon
  tone: Tone
  /** The task, as one sentence. */
  title: Text
  /** Why it is a task: the facts it was worked out from. */
  why: Text
  action?: TaskAction
}

const at = (task: TodayTask) => (task.track === PaymentTrack.AirConditioning ? 'ac' : 'contractor')

/**
 * How a task reads and what its button does. Each kind says what to do and, from the site's own
 * facts, why: the rule it follows and the numbers that set it off.
 */
export function taskCopy(task: TodayTask, overdueDays: number): TaskCopy {
  const v = {
    stage: task.stage == null ? undefined : chequeShare(task.track, task.stage),
    site: task.siteName,
    days: task.days,
    payee: task.payee,
    contract: task.contractNumber,
    count: task.count,
    limit: overdueDays,
  }
  const siteId = task.siteId ?? ''
  const cheque = (action: PaymentAction.Request | PaymentAction.Pay): Flow => ({
    kind: 'cheque',
    siteId,
    track: task.track ?? PaymentTrack.Contractor,
    stage: task.stage ?? 60,
    action,
  })
  const arrived: TaskAction = task.receiptId
    ? { label: { key: 'task.action.epoxy' }, to: '/epoxy' }
    : { label: { key: 'task.action.arrived' }, flow: cheque(PaymentAction.Pay) }

  switch (task.kind) {
    case TaskKind.ChequeOverdue:
      return {
        icon: AlarmClock,
        tone: 'problem',
        title: { key: task.receiptId ? 'task.ChequeOverdue.epoxy' : `task.ChequeOverdue.${at(task)}`, values: v },
        why: { key: 'task.ChequeOverdue.why', values: v },
        action: arrived,
      }
    case TaskKind.RequestCheque:
      // The supplier's cheque is worked out from its invoice, which only comes after the installation.
      if (task.track === PaymentTrack.AirConditioning && task.amount == null)
        return {
          icon: FileText,
          tone: 'attention',
          title: { key: 'task.AcInvoice.title', values: v },
          why: { key: 'task.AcInvoice.why', values: v },
          action: { label: { key: 'task.action.add' }, flow: { kind: 'acInvoice', siteId } },
        }
      return {
        icon: Banknote,
        tone: 'attention',
        title: { key: `task.RequestCheque.${at(task)}`, values: v },
        why: { key: `task.RequestCheque.why.${at(task)}${task.stage}`, values: v },
        action: { label: { key: 'task.action.request' }, flow: cheque(PaymentAction.Request) },
      }
    case TaskKind.ConfirmHandover:
      return {
        icon: KeyRound,
        tone: 'attention',
        title: { key: 'task.ConfirmHandover.title', values: v },
        why: { key: `task.ConfirmHandover.why.${at(task)}`, values: v },
        action: { label: { key: 'task.action.handover' }, flow: { kind: 'handover', siteId } },
      }
    case TaskKind.RecordInspection:
      return {
        icon: ClipboardCheck,
        tone: 'attention',
        title: { key: 'task.RecordInspection.title', values: v },
        why: { key: 'task.RecordInspection.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'inspection' } },
      }
    case TaskKind.FinishDrawings:
      return {
        icon: DraftingCompass,
        tone: 'attention',
        title: { key: 'task.FinishDrawings.title', values: v },
        why: { key: 'task.FinishDrawings.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'drawings' } },
      }
    case TaskKind.RecordContractor:
      return {
        icon: Signature,
        tone: 'attention',
        title: { key: 'task.RecordContractor.title', values: v },
        why: { key: 'task.RecordContractor.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'contract' } },
      }
    case TaskKind.FinishPreparation:
      return {
        icon: HardHat,
        tone: 'attention',
        title: { key: 'task.FinishPreparation.title', values: v },
        why: { key: 'task.FinishPreparation.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'preparation' } },
      }
    case TaskKind.RecordEntry:
      return {
        icon: PackageOpen,
        tone: 'attention',
        title: { key: 'task.RecordEntry.title', values: v },
        why: { key: 'task.RecordEntry.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'entry' } },
      }
    case TaskKind.RecordInstallation:
      return {
        icon: MonitorCog,
        tone: 'attention',
        title: { key: 'task.RecordInstallation.title', values: v },
        why: { key: 'task.RecordInstallation.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'step', siteId, step: 'installation' } },
      }
    case TaskKind.RecordFunds:
      return {
        icon: Landmark,
        tone: 'attention',
        title: { key: task.contractNumber ? 'task.RecordFunds.title' : 'task.RecordFunds.titleSite', values: v },
        why: { key: 'task.RecordFunds.why', values: v },
        action: { label: { key: 'task.action.dues' }, flow: { kind: 'dues', siteId } },
      }
    case TaskKind.RecordAcInstall:
      return {
        icon: Snowflake,
        tone: 'attention',
        title: { key: 'task.RecordAcInstall.title', values: v },
        why: { key: 'task.RecordAcInstall.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'facts', siteId, facts: ['acInstalledOn'] } },
      }
    case TaskKind.EpoxyQuantity:
      return {
        icon: FlaskConical,
        tone: 'attention',
        title: { key: 'task.EpoxyQuantity.title', values: v },
        why: { key: 'task.EpoxyQuantity.why', values: v },
        action: { label: { key: 'task.action.record' }, flow: { kind: 'facts', siteId, facts: ['epoxy'] } },
      }
    case TaskKind.EpoxyStock:
      return {
        icon: TrendingDown,
        tone: 'problem',
        title: { key: 'task.EpoxyStock.title', values: v },
        why: { key: 'task.EpoxyStock.why', values: { ...v, quantity: task.quantity } },
        action: { label: { key: 'task.action.epoxy' }, to: '/epoxy' },
      }
    case TaskKind.EpoxyCheque:
      return {
        icon: PackageOpen,
        tone: 'attention',
        title: { key: 'task.EpoxyCheque.title', values: v },
        why: { key: task.days === 0 ? 'task.EpoxyCheque.whyToday' : 'task.EpoxyCheque.why', values: { ...v, quantity: task.quantity } },
        action: { label: { key: 'task.action.epoxy' }, to: '/epoxy' },
      }
    case TaskKind.NoProgress:
      return {
        icon: Hourglass,
        tone: 'attention',
        title: { key: 'task.NoProgress.title', values: v },
        why: { key: task.days != null ? 'task.NoProgress.why' : 'task.NoProgress.whyNew', values: v },
      }
    case TaskKind.ChequeWaiting:
      return {
        icon: Hourglass,
        tone: 'neutral',
        title: { key: task.receiptId ? 'task.ChequeWaiting.epoxy' : `task.ChequeWaiting.${at(task)}`, values: v },
        why: { key: task.days === 0 ? 'task.ChequeWaiting.whyToday' : 'task.ChequeWaiting.why', values: v },
        action: arrived,
      }
    case TaskKind.Stage90Soon:
      return {
        icon: CalendarClock,
        tone: 'neutral',
        title: { key: `task.Stage90Soon.${at(task)}`, values: v },
        why: { key: 'task.Stage90Soon.why', values: v },
      }
    case TaskKind.MissingInvoice:
      return {
        icon: FileText,
        tone: task.urgency === TaskUrgency.Now ? 'attention' : 'neutral',
        title: { key: 'task.MissingInvoice.title', values: v },
        why: { key: task.urgency === TaskUrgency.Now ? 'task.MissingInvoice.whyInstalled' : 'task.MissingInvoice.why', values: v },
        action: { label: { key: 'task.action.add' }, flow: { kind: 'facts', siteId, facts: ['finalInvoice', 'invoiceNumber'] } },
      }
  }
}
