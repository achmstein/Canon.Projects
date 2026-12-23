import { useState } from 'react'
import { useSeesAllSites } from '@/stores/auth-store'
import { useTranslation } from 'react-i18next'
import { useCanInstall, useInstall } from '@/features/install/install-store'
import { Link, useRouterState } from '@tanstack/react-router'
import { BarChart3, Building2, ChevronLeft, CircleHelp, FlaskConical, HardHat, House, type LucideIcon, Menu, Settings, Download } from 'lucide-react'
import { useNowCount } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

type To = '/' | '/sites' | '/contractors' | '/epoxy' | '/reports' | '/settings' | '/guide'
type NavItem = { to: To; label: string; icon: LucideIcon; exact?: boolean }

const today: NavItem = { to: '/', label: 'nav.today', icon: House, exact: true }
const sites: NavItem = { to: '/sites', label: 'nav.sites', icon: Building2 }
const contractors: NavItem = { to: '/contractors', label: 'nav.contractors', icon: HardHat }
const epoxy: NavItem = { to: '/epoxy', label: 'nav.epoxy', icon: FlaskConical }
const reports: NavItem = { to: '/reports', label: 'nav.reports', icon: BarChart3 }
const settings: NavItem = { to: '/settings', label: 'nav.settings', icon: Settings }
const guide: NavItem = { to: '/guide', label: 'nav.guide', icon: CircleHelp }

/** Wider screens show every page; a phone keeps the daily four and puts the rest under More. */
const wide = [today, sites, contractors, epoxy, reports, settings]
const phone = [today, sites, epoxy, reports]
const more = [contractors, settings, guide]

/** An engineer's account sees its own sites only: the company-wide pages are left out. */
const companyWide: To[] = ['/contractors', '/epoxy', '/settings']
function useVisible() {
  const all = useSeesAllSites()
  return (items: NavItem[]) => (all ? items : items.filter((i) => !companyWide.includes(i.to)))
}

function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span className={cn('min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 font-semibold text-white tabular-nums', className)}>
      {count}
    </span>
  )
}

/** The pages, in a row in the header (tablets and up). The current one is underlined in Canon red. */
export function TopNav() {
  const { t } = useTranslation()
  const now = useNowCount()
  const visible = useVisible()
  return (
    <nav aria-label={t('nav.main')} className='hidden h-full items-stretch gap-1 md:flex'>
      {visible(wide).map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.exact, includeSearch: false }}
          title={t(item.label)}
          aria-label={t(item.label)}
          className='relative flex items-center gap-2 px-3 text-sm font-medium text-muted-foreground transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand after:opacity-0 after:transition-opacity hover:text-foreground data-[status=active]:text-foreground data-[status=active]:after:opacity-100'
        >
          <item.icon className='size-4' />
          {/* Tablets show the icons only; each still says its name to the hand and the ear. */}
          <span className='hidden lg:inline'>{t(item.label)}</span>
          {item.to === '/' && <CountBadge count={now} />}
        </Link>
      ))}
    </nav>
  )
}

const tab =
  'group relative flex flex-col items-center gap-0.5 rounded-[1.25rem] py-1.5 text-xs font-medium text-muted-foreground transition-colors select-none [-webkit-tap-highlight-color:transparent] data-[status=active]:font-semibold data-[status=active]:text-foreground'
const pill =
  'relative flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300 ease-out group-active:scale-90 group-data-[status=active]:bg-foreground/[0.07] group-data-[status=active]:text-brand dark:group-data-[status=active]:bg-white/10'

/**
 * The pages as a tab bar at the bottom of a phone screen, where the thumb is. The current page's
 * icon sits in a solid pill and its name turns bold. More opens the rest as a sheet.
 */
export function BottomNav() {
  const { t } = useTranslation()
  const now = useNowCount()
  const [open, setOpen] = useState(false)
  const canInstall = useCanInstall()
  const install = useInstall((s) => s.install)
  const path = useRouterState({ select: (s) => s.location.pathname })
  const visible = useVisible()
  const inMore = more.some((m) => path.startsWith(m.to))

  return (
    <nav
      aria-label={t('nav.main')}
      data-slot='bottom-nav'
      className='fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-[1.75rem] border border-white/40 bg-background/75 shadow-[0_10px_40px_-8px_oklch(0_0_0/0.22),0_2px_6px_-2px_oklch(0_0_0/0.08)] ring-1 ring-black/[0.04] backdrop-blur-2xl backdrop-saturate-150 md:hidden dark:border-white/10 dark:ring-white/5'
    >
      <div className='grid grid-cols-5 p-1.5'>
        {visible(phone).map((item) => (
          <Link key={item.to} to={item.to} activeOptions={{ exact: item.exact, includeSearch: false }} className={tab}>
            <span className={pill}>
              <item.icon className='size-5 [stroke-width:1.75] group-data-[status=active]:[stroke-width:2.25]' />
              {item.to === '/' && <CountBadge count={now} className='absolute -top-1.5 end-0 ring-2 ring-background' />}
            </span>
            <span className='truncate'>{t(item.label)}</span>
          </Link>
        ))}
        <button type='button' className={tab} data-status={inMore ? 'active' : undefined} onClick={() => setOpen(true)} aria-haspopup='dialog'>
          <span className={pill}>
            <Menu className='size-5 [stroke-width:1.75] group-data-[status=active]:[stroke-width:2.25]' />
          </span>
          <span className='truncate'>{t('nav.more')}</span>
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className='px-1 text-lg'>{t('nav.more')}</DialogTitle>
          <DialogDescription className='sr-only'>{t('nav.more')}</DialogDescription>
          <ul className='grid gap-1'>
            {visible(more).map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className='flex items-center gap-3 rounded-xl px-3 py-3 text-base transition-colors hover:bg-muted data-[status=active]:bg-muted data-[status=active]:font-semibold'
                >
                  <span className='flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground'>
                    <item.icon className='size-5' />
                  </span>
                  <span className='flex-1'>{t(item.label)}</span>
                  <ChevronLeft className='size-4 text-muted-foreground ltr:rotate-180' />
                </Link>
              </li>
            ))}
            {canInstall && (
              <li>
                <button
                  type='button'
                  onClick={() => {
                    setOpen(false)
                    void install()
                  }}
                  className='flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-base transition-colors hover:bg-muted'
                >
                  <span className='flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
                    <Download className='size-5' />
                  </span>
                  <span className='flex-1'>{t('install.title')}</span>
                  <ChevronLeft className='size-4 text-muted-foreground ltr:rotate-180' />
                </button>
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </nav>
  )
}
