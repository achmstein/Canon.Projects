import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { getRouteApi } from '@tanstack/react-router'
import { Download, Plus, Search, X } from 'lucide-react'
import { EpoxySupply, SiteAlert, type SiteDto, SitePhase } from '@/web-api-client'
import { exportUrl } from '@/lib/api'
import { useContractors, useSites } from '@/lib/queries'
import { matches } from '@/lib/search'
import { useCanEdit } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import { Skeleton } from '@/components/ui/skeleton'
import { Main } from '@/components/layout/main'
import { OptionSelect } from '@/components/option-select'
import { PageHeader } from '@/components/page'
import { useFlow } from '@/features/flows/flow-store'
import { SitesTable } from './sites-table'

const route = getRouteApi('/_authenticated/sites')

type View = 'all' | 'waiting' | 'followUp' | 'completed'

/** The first day of this month, as the API writes dates (yyyy-mm-dd). */
const monthStart = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** The everyday questions, one tap each: which cheques are we waiting for, what needs chasing, what is done. */
const inView: Record<View, (s: SiteDto) => boolean> = {
  all: () => true,
  waiting: (s) => s.phase === SitePhase.AwaitingCheque,
  followUp: (s) => s.alerts.includes(SiteAlert.ChequeOverdue) || s.alerts.includes(SiteAlert.NoProgress),
  completed: (s) => s.phase === SitePhase.Completed,
}

type EpoxyFilter = 'used' | EpoxySupply

const epoxyFilters: EpoxyFilter[] = ['used', EpoxySupply.OnUs, EpoxySupply.OnContractor, EpoxySupply.None]

/** A site uses epoxy once someone is named to supply it. */
const usesEpoxy = (s: SiteDto, filter: EpoxyFilter) => (filter === 'used' ? s.epoxySupply !== EpoxySupply.None : s.epoxySupply === filter)

/**
 * Where a site comes in the list: what needs the user first (an overdue cheque, then a cheque to
 * request, then anything else to see to), then cheques on their way, then the rest; settled sites
 * last. Sites of the same rank keep the sheet's order.
 */
const attentionRank = (s: SiteDto) =>
  s.alerts.includes(SiteAlert.ChequeOverdue) ? 0
  : s.alerts.includes(SiteAlert.ChequeDue) ? 1
  : s.phase !== SitePhase.Completed && s.alerts.some((a) => a !== SiteAlert.Duplicate) ? 2
  : s.phase === SitePhase.AwaitingCheque ? 3
  : s.phase === SitePhase.Completed ? 5
  : 4

export function Sites() {
  const { t } = useTranslation()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const canEdit = useCanEdit()
  const { start } = useFlow()
  const sites = useSites()
  const contractors = useContractors()

  const set = (patch: Partial<typeof search>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const view: View = search.view ?? 'all'
  // Search and filters first; the view then splits what is left, so its counts follow the filters.
  const filtered = useMemo(
    () =>
      (sites.data ?? []).filter(
        (s) =>
          matches(search.q ?? '', s.name, s.contractNumber, s.contractorName, s.engineerName) &&
          (!search.contractor || s.contractorId === search.contractor) &&
          (!search.alert || s.alerts.includes(search.alert)) &&
          (!search.epoxy || usesEpoxy(s, search.epoxy)) &&
          (!search.paid || s.payments.some((p) => !!p.paidOn && p.paidOn >= monthStart()))
      ),
    [sites.data, search.q, search.contractor, search.alert, search.epoxy, search.paid]
  )
  const rows = useMemo(() => filtered.filter(inView[view]).sort((a, b) => attentionRank(a) - attentionRank(b)), [filtered, view])

  return (
    <Main>
      <PageHeader
        title={t('nav.sites')}
        actions={
          <>
            <Button variant='outline' asChild>
              <a href={exportUrl(search.contractor)} download>
                <Download />
                <span className='max-sm:sr-only'>{t('common.export')}</span>
              </a>
            </Button>
            {canEdit && (
              <Button onClick={() => start({ kind: 'newSite', contractorId: search.contractor })}>
                <Plus />
                {t('sites.new')}
              </Button>
            )}
          </>
        }
      />

      <div className='flex flex-col gap-2 md:flex-row md:items-center'>
        <div className='relative w-full md:w-64'>
          <Search className='pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            type='search'
            aria-label={t('common.search')}
            placeholder={t('sites.searchHint')}
            className='ps-8'
            value={search.q ?? ''}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
        </div>
        {/* On a phone the filters scroll sideways in one row instead of stacking. */}
        <div className='-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:overflow-visible md:px-0 md:pb-0'>
        <OptionSelect
          label={t('sites.contractor')}
          className='w-40 shrink-0 md:w-44'
          value={search.contractor}
          onChange={(contractor) => set({ contractor })}
          allLabel={t('sites.allContractors')}
          options={(contractors.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
        />
        <OptionSelect
          label={t('sites.alert')}
          className='w-40 shrink-0 md:w-44'
          value={search.alert}
          onChange={(alert) => set({ alert: alert as SiteAlert | undefined })}
          allLabel={t('sites.allAlerts')}
          options={Object.values(SiteAlert).map((a) => ({ value: a, label: t(`alert.${a}`) }))}
        />
        <OptionSelect
          label={t('nav.epoxy')}
          className='w-40 shrink-0 md:w-44'
          value={search.epoxy}
          onChange={(epoxy) => set({ epoxy: epoxy as EpoxyFilter | undefined })}
          allLabel={t('sites.epoxy.all')}
          options={epoxyFilters.map((f) => ({ value: f, label: t(`sites.epoxy.${f}`) }))}
        />
        {search.paid && (
          <button
            type='button'
            onClick={() => set({ paid: undefined })}
            className='flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-medium text-primary-foreground'
          >
            {t('sites.paidThisMonth')}
            <X className='size-3.5' />
          </button>
        )}
        </div>
      </div>

      <div className='-mx-4 scrollbar-none overflow-x-auto px-4 md:mx-0 md:px-0'>
        <SegmentedControl
          aria-label={t('sites.view')}
          value={view}
          onValueChange={(v) => set({ view: v === 'all' ? undefined : (v as Exclude<View, 'all'>) })}
          className='h-10'
        >
          {(Object.keys(inView) as View[]).map((v) => (
            <SegmentedControlItem key={v} value={v} className='gap-2 px-4'>
              {t(`sites.views.${v}`)}
              <span className='text-xs text-muted-foreground tabular-nums'>{filtered.filter(inView[v]).length}</span>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      {sites.isLoading ? <Skeleton className='h-96 w-full rounded-2xl' /> : <SitesTable sites={rows} />}

    </Main>
  )
}
