import { useTranslation } from 'react-i18next'
import { type SiteDto } from '@/web-api-client'
import { money } from '@/lib/format'
import { useSiteSheet } from '@/hooks/use-sheet-param'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { NextStep } from '@/components/next-step'
import { StageProgress } from '@/components/stage-progress'

/** Sites with how far their payments have come, the next step on each, and what is left to pay. */
export function SitesTable({ sites, showContractor = true }: { sites: SiteDto[]; showContractor?: boolean }) {
  const { t } = useTranslation()
  const sheet = useSiteSheet()
  const sum = (pick: (s: SiteDto) => number) => sites.reduce((a, s) => a + pick(s), 0)
  const columns = showContractor ? 6 : 5

  return (
    <>
      {/* Phones: one card per site, the whole card a tap target. */}
      <div className='space-y-2 md:hidden'>
        {sites.map((s) => (
          <button
            key={s.id}
            type='button'
            onClick={() => sheet.open(s.id)}
            className='w-full rounded-2xl border bg-card p-4 text-start shadow-[0_1px_2px_oklch(0_0_0/0.04)] transition-colors active:bg-muted/60'
          >
            <div className='min-w-0'>
              <div className='truncate font-medium'>{s.name}</div>
              <div className='truncate text-xs text-muted-foreground'>
                {showContractor && s.contractorName}
                {showContractor && s.contractorName && s.contractNumber && ' · '}
                {s.contractNumber && <bdi dir='ltr'>{s.contractNumber}</bdi>}
              </div>
            </div>
            <div className='mt-3 flex items-end justify-between gap-2'>
              <div className='space-y-2'>
                <NextStep site={s} />
                <StageProgress stage={s.paidStage} />
              </div>
              <div className='text-end'>
                <div className='text-xs text-muted-foreground'>{t('money.remaining')}</div>
                <div className='font-semibold tabular-nums'>{s.remaining > 0 ? money(s.remaining) : '—'}</div>
              </div>
            </div>
          </button>
        ))}
        {sites.length === 0 && <p className='py-10 text-center text-sm text-muted-foreground'>{t('sites.none')}</p>}
        {sites.length > 1 && (
          <div className='flex justify-between px-1 pt-1 text-sm text-muted-foreground'>
            <span>{t('sites.count', { count: sites.length })}</span>
            <span className='tabular-nums'>
              {t('money.remaining')}: <span className='font-medium text-foreground'>{money(sum((s) => s.remaining))}</span>
            </span>
          </div>
        )}
      </div>

      <div className='hidden overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_oklch(0_0_0/0.04),0_4px_16px_-6px_oklch(0_0_0/0.06)] md:block'>
        <Table>
          <TableHeader>
            <TableRow className='bg-muted/50 hover:bg-muted/50'>
              <TableHead>{t('sites.site')}</TableHead>
              {showContractor && <TableHead>{t('sites.contractor')}</TableHead>}
              <TableHead>{t('sites.progress')}</TableHead>
              <TableHead>{t('sites.next')}</TableHead>
              <TableHead className='text-end'>{t('money.finalInvoice')}</TableHead>
              <TableHead className='text-end'>{t('money.remaining')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((s) => (
              <TableRow
                key={s.id}
                className='cursor-pointer'
                onClick={() => sheet.open(s.id)}
                onKeyDown={(e) => e.key === 'Enter' && sheet.open(s.id)}
                tabIndex={0}
                aria-label={s.name}
              >
                <TableCell>
                  <div className='font-medium'>{s.name}</div>
                  {s.contractNumber && (
                    <div className='text-xs text-muted-foreground'>
                      <bdi dir='ltr'>{s.contractNumber}</bdi>
                    </div>
                  )}
                </TableCell>
                {showContractor && <TableCell className='text-muted-foreground'>{s.contractorName || '—'}</TableCell>}
                <TableCell>
                  <StageProgress stage={s.paidStage} />
                </TableCell>
                <TableCell>
                  <NextStep site={s} />
                </TableCell>
                <TableCell className='text-end text-muted-foreground tabular-nums'>
                  {s.finalInvoice != null ? money(s.finalInvoice) : '—'}
                </TableCell>
                <TableCell className='text-end font-medium tabular-nums'>
                  {s.remaining > 0 ? money(s.remaining) : <span className='text-muted-foreground'>—</span>}
                </TableCell>
              </TableRow>
            ))}
            {sites.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns} className='h-24 text-center text-muted-foreground'>
                  {t('sites.none')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {sites.length > 1 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={columns - 2} className='text-muted-foreground'>
                  {t('sites.count', { count: sites.length })}
                </TableCell>
                <TableCell className='text-end tabular-nums'>{money(sum((s) => s.finalInvoice ?? 0))}</TableCell>
                <TableCell className='text-end tabular-nums'>{money(sum((s) => s.remaining))}</TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </>
  )
}
