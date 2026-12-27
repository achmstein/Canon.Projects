import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { PaymentTrack, TaskKind, type TodayTask, TaskUrgency } from '@/web-api-client'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  Info,
  Landmark,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore, useCanEdit } from '@/stores/auth-store'
import { date, locale, money } from '@/lib/format'
import { useSettings, useSites, useToday } from '@/lib/queries'
import { type Tone } from '@/lib/tone'
import { cn } from '@/lib/utils'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Main } from '@/components/layout/main'
import { useFlow } from '@/features/flows/flow-store'
import { chequeShare } from '@/features/sites/journey'
import { InstallCard } from '@/features/install/install-sheet'
import {
  type TodayItem,
  groupTasks,
  lateIn,
  tasksOf,
  totalOf,
  urgencyOf,
} from './group'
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
 * others, and what is coming up. Each task says why it is there and opens the flow that does it.
 */
export function Today() {
  const { t } = useTranslation()
  const { data, isLoading } = useToday()
  const sites = useSites()
  const settings = useSettings()
  const user = useAuthStore((s) => s.auth.user)
  const canEdit = useCanEdit()
  const { start } = useFlow()
  const overdueDays = settings.data?.chequeOverdueDays ?? 30

  const items = groupTasks(data?.tasks ?? [])
  const now = items.filter((i) => urgencyOf(i) === TaskUrgency.Now)
  const waiting = items.filter((i) => urgencyOf(i) === TaskUrgency.Waiting)
  const soon = items.filter((i) => urgencyOf(i) === TaskUrgency.Soon)
  const sitesCount = sites.data?.length ?? 0
  const longDate = new Intl.DateTimeFormat(locale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())
  const tasksIn = (list: TodayItem[]) =>
    list.reduce((n, i) => n + tasksOf(i).length, 0)
  /** An item as one line of the briefing. */
  const headline = (item: TodayItem) => {
    if (item.kind === 'group')
      return t(`task.group.${item.taskKind}`, { count: item.tasks.length })
    if (item.kind === 'dues')
      return t('task.DuesCatchUp.title', { count: item.tasks.length })
    const copy = taskCopy(item.task, overdueDays)
    return t(copy.title.key, {
      ...copy.title.values,
      date: date(item.task.dueOn),
      amount: money(item.task.amount),
    })
  }

  return (
    <Main className='max-w-3xl'>
      <div className='flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <div className='text-sm text-muted-foreground'>{longDate}</div>
          <h1 className='truncate text-2xl font-semibold tracking-tight'>
            {t(greetingKey(), { name: user?.displayName?.split(' ')[0] ?? '' })}
          </h1>
        </div>
        {canEdit && (
          <Button
            onClick={() => start({ kind: 'newSite' })}
            className='shrink-0 rounded-full'
          >
            <Plus />
            {t('sites.new')}
          </Button>
        )}
      </div>

      <InstallCard />

      {/* The assistant's briefing: how much needs the user, then each job in one line, in order. */}
      <section className='relative overflow-hidden rounded-3xl bg-primary p-5 text-primary-foreground shadow-sm sm:p-6'>
        <div
          aria-hidden
          className='pointer-events-none absolute -end-10 -top-16 size-48 rounded-full bg-white/10 blur-2xl'
        />
        {isLoading ? (
          <Skeleton className='h-20 w-2/3 bg-white/20' />
        ) : (
          <>
            <div className='relative flex items-center gap-4'>
              <div className='text-6xl leading-none font-semibold tracking-tight tabular-nums'>
                {now.length}
              </div>
              <div className='min-w-0'>
                <div className='text-lg leading-snug font-medium'>
                  {now.length
                    ? t('today.needYou', { count: now.length })
                    : t('today.allClear')}
                </div>
                <div className='mt-1 flex items-center gap-1.5 text-xs opacity-80'>
                  <Sparkles className='size-3.5 shrink-0' />
                  {t('today.workedOut', { count: sitesCount })}
                </div>
              </div>
            </div>
            {now.length > 0 && (
              <ol className='relative mt-5 grid grid-cols-1 gap-0.5 border-t border-white/15 pt-3'>
                {now.map((item, i) => {
                  const total = totalOf(item)
                  return (
                    <li key={i}>
                      <button
                        type='button'
                        onClick={() =>
                          document
                            .getElementById(`today-${i}`)
                            ?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'center',
                            })
                        }
                        className='-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-start transition-colors hover:bg-white/10 active:bg-white/15'
                      >
                        <span className='flex size-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold tabular-nums'>
                          {i + 1}
                        </span>
                        <span className='min-w-0 flex-1 truncate text-sm'>
                          {headline(item)}
                        </span>
                        {total != null && (
                          <span className='shrink-0 text-sm font-medium tabular-nums opacity-80'>
                            {money(total)}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
            {(waiting.length > 0 || soon.length > 0) && (
              <div className='relative mt-4 flex flex-wrap gap-2 text-xs'>
                {waiting.length > 0 && (
                  <span className='rounded-full bg-white/15 px-3 py-1'>
                    {t('today.waitingCount', { count: tasksIn(waiting) })}
                  </span>
                )}
                {soon.length > 0 && (
                  <span className='rounded-full bg-white/15 px-3 py-1'>
                    {t('today.soonCount', { count: tasksIn(soon) })}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {isLoading ? (
        <div className='grid grid-cols-1 gap-3'>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className='h-28 rounded-2xl' />
          ))}
        </div>
      ) : (
        <>
          {now.length === 0 && (
            <div className='flex flex-col items-center gap-3 rounded-3xl border border-dashed py-10 text-center'>
              <span className='flex size-12 items-center justify-center rounded-full bg-success/15 text-success'>
                <Check className='size-6' />
              </span>
              <div className='text-sm text-muted-foreground'>
                {t('today.allClearHint')}
              </div>
            </div>
          )}
          <TaskSection
            anchors
            title={t('today.now')}
            items={now}
            overdueDays={overdueDays}
            canEdit={canEdit}
          />
          <TaskSection
            title={t('today.waiting')}
            hint={t('today.waitingHint')}
            items={waiting}
            overdueDays={overdueDays}
            canEdit={canEdit}
          />
          <TaskSection
            title={t('today.soon')}
            hint={t('today.soonHint')}
            items={soon}
            overdueDays={overdueDays}
            canEdit={canEdit}
          />
          <Link
            to='/reports'
            className='flex items-center justify-center gap-1 py-2 text-sm text-muted-foreground hover:text-foreground'
          >
            {t('today.seeReports')}
            <ChevronLeft className='size-4 ltr:rotate-180' />
          </Link>
        </>
      )}
    </Main>
  )
}

function TaskSection({
  title,
  hint,
  items,
  overdueDays,
  canEdit,
  anchors,
}: {
  title: string
  hint?: string
  items: TodayItem[]
  overdueDays: number
  canEdit: boolean
  /** Give each item an id the briefing can scroll to. */
  anchors?: boolean
}) {
  if (items.length === 0) return null
  const count = items.reduce((n, i) => n + tasksOf(i).length, 0)
  return (
    <section className='grid grid-cols-1 gap-3'>
      <div className='flex items-baseline justify-between gap-3 px-1'>
        <h2 className='text-base font-semibold'>
          {title}{' '}
          <span className='text-sm font-normal text-muted-foreground tabular-nums'>
            {count}
          </span>
        </h2>
        {hint && (
          <span className='truncate text-xs text-muted-foreground'>{hint}</span>
        )}
      </div>
      <ul className='grid grid-cols-1 gap-2.5'>
        {items.map((item, i) => {
          const id = anchors ? `today-${i}` : undefined
          if (item.kind === 'dues')
            return (
              <DuesCatchUpCard
                key='dues'
                id={id}
                tasks={item.tasks}
                canEdit={canEdit}
              />
            )
          if (item.kind === 'group')
            return (
              <GroupCard
                key={`g-${item.taskKind}`}
                id={id}
                item={item}
                overdueDays={overdueDays}
                canEdit={canEdit}
              />
            )
          return (
            <TaskCard
              key={`${item.task.kind}-${item.task.siteId ?? item.task.receiptId ?? ''}-${item.task.track}-${item.task.stage ?? ''}-${i}`}
              id={id}
              task={item.task}
              overdueDays={overdueDays}
              canEdit={canEdit}
            />
          )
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

/** How many rows a group card shows before "Show all". */
const groupPreview = 4

/**
 * Several tasks of one kind as one job: a heading that says what and how much, then a compact row
 * per site with what tells it apart (stage, contractor, days, amount) and its own small button.
 */
function GroupCard({
  id,
  item,
  overdueDays,
  canEdit,
}: {
  id?: string
  item: Extract<TodayItem, { kind: 'group' }>
  overdueDays: number
  canEdit: boolean
}) {
  const { t } = useTranslation()
  const sheet = useSiteSheet()
  const [all, setAll] = useState(false)
  const run = useRunAction()
  const first = taskCopy(item.tasks[0], overdueDays)
  const Icon = first.icon
  const total = totalOf(item)
  const shown = all ? item.tasks : item.tasks.slice(0, groupPreview)
  const daysKey =
    item.taskKind === TaskKind.Stage90Soon
      ? 'task.row.inDays'
      : item.taskKind === TaskKind.RequestCheque || item.taskKind === TaskKind.EpoxyCheque
        ? 'task.row.dueFor'
        : 'task.row.waitingFor'

  return (
    <li
      id={id}
      className='scroll-mt-24 overflow-hidden rounded-2xl border bg-card shadow-xs'
    >
      <div className='flex items-center gap-3 p-4 pb-3'>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            toneTile[first.tone]
          )}
        >
          <Icon className='size-5' />
        </span>
        <div className='min-w-0 flex-1'>
          <div className='leading-snug font-medium'>
            {t(`task.group.${item.taskKind}`, { count: item.tasks.length })}
          </div>
          <div className='mt-0.5 text-sm text-muted-foreground'>
            {total != null
              ? t('task.group.total', { amount: money(total) })
              : t(`task.group.hint.${item.taskKind}`, { defaultValue: '' })}
            {lateIn(item) > 0 && (
              <span className='font-medium text-destructive'>
                {' · '}
                {t('task.group.late', { count: lateIn(item) })}
              </span>
            )}
          </div>
        </div>
      </div>
      <ul className='divide-y divide-border/70 border-t'>
        {shown.map((task, i) => {
          const copy = taskCopy(task, overdueDays)
          const say = (text: Text) =>
            t(text.key, {
              ...text.values,
              date: date(task.dueOn),
              amount: money(task.amount),
            })
          const name =
            task.siteName ??
            (task.contractNumber
              ? t('task.row.contract', { contract: task.contractNumber })
              : task.payee)
          // The waiting time first: it sets the order, and must not be the part cut off.
          const facts = [
            // Why it is not handed over yet, as Morsi last said.
            task.note ? t('task.row.because', { reason: task.note }) : undefined,
            task.days != null
              ? t(
                  `${
                    task.kind === TaskKind.ChequeOverdue || task.kind === TaskKind.ChequeWaiting
                      ? 'task.row.requestedFor'
                      : daysKey
                  }${task.days === 0 ? 'Today' : ''}`,
                  { days: task.days }
                )
              : undefined,
            task.stage != null && task.kind !== TaskKind.ConfirmHandover
              ? t('task.row.stage', { stage: chequeShare(task.track, task.stage) })
              : undefined,
            // Who the cheque is paid to: the air conditioning's is not the contractor's.
            (task.track === PaymentTrack.AirConditioning ? task.payee : undefined) ?? task.contractorName ?? (task.siteName ? task.payee : undefined),
            task.count != null && task.count > 1
              ? t('flow.catchUp.sites', { count: task.count })
              : undefined,
          ].filter(Boolean)
          const open =
            task.siteId && task.siteName
              ? () => sheet.open(task.siteId!)
              : undefined
          // Tapping a row does its job; only the small icon opens the site.
          const act = canEdit && copy.action ? () => run(copy.action!) : open
          return (
            <li
              key={`${task.siteId ?? task.receiptId}-${task.track}-${task.stage ?? ''}-${i}`}
              className='flex items-center'
            >
              <button
                type='button'
                disabled={!act}
                onClick={act}
                className='flex min-w-0 flex-1 items-center gap-3 py-2.5 ps-4 pe-2 text-start transition-colors hover:bg-muted/40 active:bg-muted disabled:cursor-default'
              >
                <span className='min-w-0 flex-1'>
                  <span className='flex items-center gap-1.5 truncate text-sm font-medium'>
                    {task.kind === TaskKind.ChequeOverdue && (
                      <span className='size-2 shrink-0 rounded-full bg-destructive' aria-label={t('task.row.late')} />
                    )}
                    <span className='truncate'>{name}</span>
                  </span>
                  <span className='line-clamp-2 text-xs text-muted-foreground'>
                    {facts.join(' · ')}
                  </span>
                </span>
                {task.amount != null && (
                  <span className='shrink-0 text-sm font-semibold tabular-nums'>
                    {money(task.amount)}
                  </span>
                )}
                {canEdit && copy.action && (
                  <span className='flex h-8 shrink-0 items-center rounded-full bg-secondary px-3 text-sm font-medium text-secondary-foreground'>
                    {say(copy.action.label)}
                  </span>
                )}
              </button>
              {open && (
                <button
                  type='button'
                  onClick={open}
                  aria-label={t('today.openSite')}
                  title={t('today.openSite')}
                  className='me-2 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted'
                >
                  <Info className='size-4' />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {item.tasks.length > groupPreview && (
        <button
          type='button'
          onClick={() => setAll((v) => !v)}
          className='flex w-full items-center justify-center gap-1 border-t py-2.5 text-sm font-medium text-primary transition-colors hover:bg-muted/50'
        >
          {all
            ? t('task.group.less')
            : t('task.group.more', { count: item.tasks.length })}
          <ChevronDown
            className={cn('size-4 transition-transform', all && 'rotate-180')}
          />
        </button>
      )}
    </li>
  )
}

/** The contracts whose dues were never recorded, as one card: a backlog answered on one screen. */
function DuesCatchUpCard({
  id,
  tasks,
  canEdit,
}: {
  id?: string
  tasks: TodayTask[]
  canEdit: boolean
}) {
  const { t } = useTranslation()
  const { start } = useFlow()
  const sites = tasks.reduce((n, x) => n + (x.count ?? 1), 0)
  const names = tasks.map((x) => x.contractNumber || x.siteName).filter(Boolean)
  return (
    <li
      id={id}
      className='scroll-mt-24 rounded-2xl border bg-card shadow-xs transition-shadow hover:shadow-md'
    >
      <div className='flex gap-3 p-4'>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            toneTile.attention
          )}
        >
          <Landmark className='size-5' />
        </span>
        <div className='min-w-0 flex-1'>
          <div className='leading-snug font-medium'>
            {t('task.DuesCatchUp.title', { count: tasks.length })}
          </div>
          <div className='mt-1 text-sm text-muted-foreground'>
            {t('task.DuesCatchUp.why', { count: sites })}
          </div>
          <div
            className='mt-1.5 truncate text-xs text-muted-foreground/80'
            dir='ltr'
          >
            {names.slice(0, 6).join(' · ')}
            {names.length > 6 && ' …'}
          </div>
          {canEdit && (
            <div className='mt-3 flex justify-end'>
              <Button
                size='sm'
                className='rounded-full max-sm:w-full'
                onClick={() =>
                  start({
                    kind: 'duesCatchUp',
                    contracts: tasks.map((x) => ({
                      siteId: x.siteId!,
                      contractNumber: x.contractNumber,
                      siteName: x.siteName,
                      count: x.count ?? 1,
                    })),
                  })
                }
              >
                {t('task.action.catchUp')}
                <ArrowLeft className='size-4 ltr:rotate-180' />
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

function TaskCard({
  id,
  task,
  overdueDays,
  canEdit,
}: {
  id?: string
  task: TodayTask
  overdueDays: number
  canEdit: boolean
}) {
  const { t } = useTranslation()
  const sheet = useSiteSheet()
  const { start } = useFlow()
  const copy = taskCopy(task, overdueDays)
  const say = (text: Text) =>
    t(text.key, {
      ...text.values,
      date: date(task.dueOn),
      amount: money(task.amount),
    })
  const Icon = copy.icon
  // A site-level task opens its site; a contract-wide one names the contract instead.
  const openSite =
    task.siteId && task.siteName ? () => sheet.open(task.siteId!) : undefined
  const run = useRunAction()
  // Tapping the card does its job, as its button does.
  const act = canEdit && copy.action ? () => run(copy.action!) : openSite

  const meta = [task.siteName, task.contractorName ?? task.payee]
    .filter(Boolean)
    .join(' · ')
  return (
    <li
      id={id}
      className='group scroll-mt-24 rounded-2xl border bg-card shadow-xs transition-shadow hover:shadow-md'
    >
      <div className='flex gap-3 p-4'>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            toneTile[copy.tone]
          )}
        >
          <Icon className='size-5' />
        </span>
        <div className='min-w-0 flex-1'>
          <button
            type='button'
            disabled={!act}
            onClick={act}
            className='block w-full text-start disabled:cursor-default'
          >
            <div className='flex items-start justify-between gap-3'>
              <div className='leading-snug font-medium'>{say(copy.title)}</div>
              {task.amount != null && (
                <div className='shrink-0 text-sm font-semibold tabular-nums'>
                  {money(task.amount)}
                </div>
              )}
            </div>
            <div className='mt-1 text-sm text-muted-foreground'>
              {task.note ? t('task.row.because', { reason: task.note }) : say(copy.why)}
            </div>
            {meta && (
              <div className='mt-1.5 truncate text-xs text-muted-foreground/80'>
                {meta}
              </div>
            )}
          </button>
          {openSite && (
            <button
              type='button'
              onClick={openSite}
              className='mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline'
            >
              <Info className='size-3.5' />
              {t('today.openSite')}
            </button>
          )}
          {canEdit && copy.action && (
            <div className='mt-3 flex justify-end'>
              {'flow' in copy.action ? (
                <Button
                  size='sm'
                  variant={copy.tone === 'neutral' ? 'outline' : 'default'}
                  className='rounded-full max-sm:w-full'
                  onClick={() =>
                    'flow' in copy.action! && start(copy.action.flow)
                  }
                >
                  {say(copy.action.label)}
                  <ArrowLeft className='size-4 ltr:rotate-180' />
                </Button>
              ) : (
                <Button
                  size='sm'
                  variant='outline'
                  className='rounded-full max-sm:w-full'
                  asChild
                >
                  <Link to={copy.action.to}>
                    {say(copy.action.label)}
                    <ArrowLeft className='size-4 ltr:rotate-180' />
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
