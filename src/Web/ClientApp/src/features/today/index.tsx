import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { PaymentTrack, TaskKind, type TodayTask, TaskUrgency } from '@/web-api-client'
import { Check, ChevronDown, ChevronLeft, Landmark, type LucideIcon, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore, useCanEdit } from '@/stores/auth-store'
import { date, locale, money } from '@/lib/format'
import { useSettings, useToday } from '@/lib/queries'
import { type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { InfoTip } from '@/components/info-tip'
import { Main } from '@/components/layout/main'
import { useFlow } from '@/features/flows/flow-store'
import { chequeShare } from '@/features/sites/journey'
import { InstallCard } from '@/features/install/install-sheet'
import { type TodayItem, groupTasks, lateIn, tasksOf, totalOf, urgencyOf } from './group'
import { type TaskAction, type Text, taskCopy } from './task-copy'

const toneTile: Record<Tone, string> = {
  problem: 'bg-destructive/12 text-destructive',
  attention: 'bg-warning/20 text-warning-foreground',
  neutral: 'bg-muted text-muted-foreground',
  ok: 'bg-success/15 text-success',
}

/** Good morning / afternoon / evening, by the clock. */
const greetingKey = () => {
  const h = new Date().getHours()
  return h < 12 ? 'today.morning' : h < 17 ? 'today.afternoon' : 'today.evening'
}

/**
 * The day's work, worked out from the sites' own facts: what needs the user now, what waits on
 * others, and what is coming up. One list, each job once: what to do, where, how much, and its
 * button. Why it is there is behind its ⓘ.
 */
export function Today() {
  const { t } = useTranslation()
  const { data, isLoading } = useToday()
  const settings = useSettings()
  const user = useAuthStore((s) => s.auth.user)
  const canEdit = useCanEdit()
  const { start } = useFlow()
  const overdueDays = settings.data?.chequeOverdueDays ?? 30

  const items = groupTasks(data?.tasks ?? [])
  const of = (urgency: TaskUrgency) => items.filter((i) => urgencyOf(i) === urgency)
  const now = of(TaskUrgency.Now)
  const longDate = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const section = { overdueDays, canEdit }

  return (
    <Main className='max-w-3xl'>
      <div className='flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <div className='text-sm text-muted-foreground'>{longDate}</div>
          <h1 className='truncate text-2xl font-semibold tracking-tight'>{t(greetingKey(), { name: user?.displayName?.split(' ')[0] ?? '' })}</h1>
        </div>
        {canEdit && (
          <Button onClick={() => start({ kind: 'newSite' })} className='shrink-0 rounded-full'>
            <Plus />
            {t('sites.new')}
          </Button>
        )}
      </div>

      <InstallCard />

      {isLoading ? (
        <Skeleton className='h-80 rounded-2xl' />
      ) : (
        <>
          {now.length === 0 && (
            <div className='flex flex-col items-center gap-3 rounded-2xl border bg-card py-10 text-center'>
              <span className='flex size-12 items-center justify-center rounded-full bg-success/15 text-success'>
                <Check aria-hidden className='size-6' />
              </span>
              <div className='font-medium'>{t('today.allClear')}</div>
            </div>
          )}
          <TaskSection title={t('today.now')} items={now} {...section} />
          <TaskSection title={t('today.waiting')} items={of(TaskUrgency.Waiting)} {...section} />
          <TaskSection title={t('today.soon')} items={of(TaskUrgency.Soon)} {...section} />
          <Link to='/reports' className='flex items-center justify-center gap-1 py-2 text-sm text-muted-foreground hover:text-foreground'>
            {t('today.seeReports')}
            <ChevronLeft className='size-4 ltr:rotate-180' />
          </Link>
        </>
      )}
    </Main>
  )
}

function TaskSection({ title, items, overdueDays, canEdit }: { title: string; items: TodayItem[]; overdueDays: number; canEdit: boolean }) {
  if (items.length === 0) return null
  return (
    <section className='space-y-2'>
      <h2 className='px-1 text-base font-semibold'>
        {title} <span className='text-sm font-normal text-muted-foreground tabular-nums'>{items.reduce((n, i) => n + tasksOf(i).length, 0)}</span>
      </h2>
      <ul className='divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card'>
        {items.map((item) => {
          if (item.kind === 'dues') return <DuesRow key='dues' tasks={item.tasks} canEdit={canEdit} />
          if (item.kind === 'group' && item.tasks.length > 1) return <GroupRows key={`g-${item.taskKind}`} item={item} overdueDays={overdueDays} canEdit={canEdit} />
          const x = item.kind === 'group' ? item.tasks[0] : item.task
          return <TaskRow key={`${x.kind}-${x.siteId ?? x.receiptId ?? ''}-${x.track}-${x.stage ?? ''}`} task={x} overdueDays={overdueDays} canEdit={canEdit} />
        })}
      </ul>
    </section>
  )
}

/** Does a task's job: starts its flow, or goes to its page. */
function useRunAction() {
  const { start } = useFlow()
  const navigate = useNavigate()
  return (action: TaskAction) => ('flow' in action ? start(action.flow) : void navigate({ to: action.to }))
}

function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) {
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', toneTile[tone])}>
      <Icon aria-hidden className='size-4.5' />
    </span>
  )
}

/** A job on one row: tapping it does the job, as its button says; the ⓘ at the end says why. */
function Row({ tile, title, fact, amount, action, onClick, info }: { /** None for a row under its group's heading, which it lines up with. */ tile?: ReactNode; title: ReactNode; fact?: ReactNode; amount?: number; action?: string; onClick?: () => void; info: ReactNode }) {
  return (
    <li className='flex items-center pe-1'>
      <button
        type='button'
        disabled={!onClick}
        onClick={onClick}
        className={cn('flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pe-1 text-start transition-colors hover:bg-muted/40 active:bg-muted disabled:cursor-default', tile ? 'ps-4' : 'ps-16')}
      >
        {tile}
        <span className='min-w-0 flex-1'>
          <span className={cn('line-clamp-2 text-sm leading-snug', tile && 'font-semibold')}>{title}</span>
          {fact && <span className='mt-0.5 line-clamp-2 text-xs text-muted-foreground'>{fact}</span>}
        </span>
        {amount != null && <span className={cn('shrink-0 text-sm tabular-nums', tile && 'font-semibold')}>{money(amount)}</span>}
        {action && <span className='flex h-8 shrink-0 items-center rounded-full bg-secondary px-3 text-sm font-medium text-secondary-foreground'>{action}</span>}
      </button>
      {info}
    </li>
  )
}

/** Why a task is there, who it is with, and the way to its site. */
function TaskInfo({ task, overdueDays }: { task: TodayTask; overdueDays: number }) {
  const { t } = useTranslation()
  const sheet = useSiteSheet()
  const say = useSay(task)
  // The air conditioning's cheque is paid to its supplier, not to the contractor.
  const who = (task.track === PaymentTrack.AirConditioning ? task.payee : undefined) ?? task.contractorName ?? task.payee
  return (
    <InfoTip>
      <p>{task.note ? t('task.row.because', { reason: task.note }) : say(taskCopy(task, overdueDays).why)}</p>
      {who && <p className='text-muted-foreground'>{who}</p>}
      {task.siteId && task.siteName && (
        <Button variant='outline' size='sm' className='w-full rounded-full' onClick={() => sheet.open(task.siteId!)}>
          {t('today.openSite')}
        </Button>
      )}
    </InfoTip>
  )
}

function useSay(task: TodayTask) {
  const { t } = useTranslation()
  return (text: Text) => t(text.key, { ...text.values, date: date(task.dueOn), amount: money(task.amount) })
}

/** What tapping a task does: its job, or its site for someone who only looks. */
function useAct(task: TodayTask, overdueDays: number, canEdit: boolean) {
  const sheet = useSiteSheet()
  const run = useRunAction()
  const { action } = taskCopy(task, overdueDays)
  if (canEdit && action) return () => run(action)
  return task.siteId && task.siteName ? () => sheet.open(task.siteId!) : undefined
}

/** One job of its kind: what to do, then where. */
function TaskRow({ task, overdueDays, canEdit }: { task: TodayTask; overdueDays: number; canEdit: boolean }) {
  const { t, i18n } = useTranslation()
  const say = useSay(task)
  const copy = taskCopy(task, overdueDays)
  const short = `task.short.${task.kind}`
  // A cheque being followed up is told by how long it has been awaited.
  const awaited = (task.kind === TaskKind.ChequeOverdue || task.kind === TaskKind.ChequeWaiting) && !!task.days && t('task.row.daysAgo', { days: task.days })
  const where =
    task.siteName ??
    (task.contractNumber
      ? t('task.row.contract', { contract: task.contractNumber })
      : task.kind === TaskKind.EpoxyStock
        ? t('task.row.left', { quantity: task.quantity })
        : task.payee)
  return (
    <Row
      tile={<Tile icon={copy.icon} tone={copy.tone} />}
      title={i18n.exists(short) ? t(short) : say(copy.title)}
      fact={[where, awaited].filter(Boolean).join(' · ')}
      amount={task.amount}
      action={canEdit && copy.action ? say(copy.action.label) : undefined}
      onClick={useAct(task, overdueDays, canEdit)}
      info={<TaskInfo task={task} overdueDays={overdueDays} />}
    />
  )
}

/** How many rows a group shows before "Show all". */
const groupPreview = 4

/** Several jobs of one kind: a heading that says what and how much, then a row per site. */
function GroupRows({ item, overdueDays, canEdit }: { item: Extract<TodayItem, { kind: 'group' }>; overdueDays: number; canEdit: boolean }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const first = taskCopy(item.tasks[0], overdueDays)
  const total = totalOf(item)
  return (
    <>
      <li className='flex min-h-14 items-center gap-3 px-4 py-2.5'>
        <Tile icon={first.icon} tone={first.tone} />
        <span className='min-w-0 flex-1 text-sm leading-snug font-semibold'>
          {t(`task.group.${item.taskKind}`, { count: item.tasks.length })}
          {lateIn(item) > 0 && <span className='block text-xs font-normal text-destructive'>{t('task.group.late', { count: lateIn(item) })}</span>}
        </span>
        {total != null && <span className='shrink-0 text-sm font-semibold tabular-nums'>{money(total)}</span>}
      </li>
      {(all ? item.tasks : item.tasks.slice(0, groupPreview)).map((task, i) => (
        <GroupRow key={`${task.siteId ?? task.receiptId}-${task.track}-${task.stage ?? ''}-${i}`} task={task} overdueDays={overdueDays} canEdit={canEdit} />
      ))}
      {item.tasks.length > groupPreview && (
        <li>
          <button type='button' onClick={() => setAll((v) => !v)} className='flex w-full items-center justify-center gap-1 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-muted/50'>
            {all ? t('task.group.less') : t('task.group.more', { count: item.tasks.length })}
            <ChevronDown className={cn('size-4 transition-transform', all && 'rotate-180')} />
          </button>
        </li>
      )}
    </>
  )
}

/** A site in a group: its name, and the one thing that tells it apart (which cheque, or how long it has waited). */
function GroupRow({ task, overdueDays, canEdit }: { task: TodayTask; overdueDays: number; canEdit: boolean }) {
  const { t } = useTranslation()
  const say = useSay(task)
  const { action } = taskCopy(task, overdueDays)
  const late = task.kind === TaskKind.ChequeOverdue
  const followedUp = late || task.kind === TaskKind.ChequeWaiting
  const stage = task.stage != null && task.kind !== TaskKind.ConfirmHandover && t(task.track === PaymentTrack.AirConditioning ? 'task.row.acStage' : 'task.row.stage', { stage: chequeShare(task.track, task.stage) })
  const days = !!task.days && (task.kind === TaskKind.Stage90Soon ? t('task.row.inDays', { days: task.days }) : (followedUp || !stage) && t('task.row.daysAgo', { days: task.days }))
  return (
    <Row
      title={
        <>
          {late && <span className='me-1.5 inline-block size-2 rounded-full bg-destructive align-middle' aria-label={t('task.row.late')} />}
          {task.siteName ?? (task.contractNumber ? t('task.row.contract', { contract: task.contractNumber }) : task.payee)}
        </>
      }
      fact={[stage, days].filter(Boolean).join(' · ')}
      amount={task.amount}
      action={canEdit && action ? say(action.label) : undefined}
      onClick={useAct(task, overdueDays, canEdit)}
      info={<TaskInfo task={task} overdueDays={overdueDays} />}
    />
  )
}

/** The contracts whose dues were never recorded, as one row: a backlog answered on one screen. */
function DuesRow({ tasks, canEdit }: { tasks: TodayTask[]; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const names = tasks.map((x) => x.contractNumber || x.siteName).filter(Boolean)
  const contracts = tasks.map((x) => ({ siteId: x.siteId!, contractNumber: x.contractNumber, siteName: x.siteName, count: x.count ?? 1 }))
  return (
    <Row
      tile={<Tile icon={Landmark} tone='attention' />}
      title={t('task.DuesCatchUp.title', { count: tasks.length })}
      action={canEdit ? t('task.action.catchUp') : undefined}
      onClick={canEdit ? () => start({ kind: 'duesCatchUp', contracts }) : undefined}
      info={
        <InfoTip>
          <p>{t('task.DuesCatchUp.why', { count: tasks.reduce((n, x) => n + (x.count ?? 1), 0) })}</p>
          <p className='text-muted-foreground' dir='ltr'>{names.join(' · ')}</p>
        </InfoTip>
      }
    />
  )
}
