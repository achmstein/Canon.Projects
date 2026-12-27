import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { type SettingsDto, SiteAlert, UpdateSettingsCommand } from '@/web-api-client'
import { settingsApi } from '@/lib/api'
import { useRefresh, useSettings, useSites } from '@/lib/queries'
import { useIsAdmin } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { WithInfo } from '@/components/info-tip'
import { Input } from '@/components/ui/input'
import { NumberField } from '@/components/ui/number-field'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'


const numValue = (v: string) => (v.trim() === '' ? null : Number(v))
const text = (v: number | null) => (v == null ? '' : String(v))

export function General() {
  const settings = useSettings()
  if (!settings.data) return <Skeleton className='h-96' />
  return <GeneralForm key={JSON.stringify(settings.data)} settings={settings.data} />
}

const pct = (v: number) => String(Math.round(v * 1000) / 10)

function GeneralForm({ settings }: { settings: SettingsDto }) {
  const { t } = useTranslation()
  const isAdmin = useIsAdmin()
  const refresh = useRefresh()
  const [noProgress, setNoProgress] = useState(String(settings.noProgressDays))
  const [overdue, setOverdue] = useState(String(settings.chequeOverdueDays))
  const [shares, setShares] = useState([settings.share60, settings.share80, settings.share90, settings.share100].map(pct))
  const [taxRate, setTaxRate] = useState(pct(settings.withholdingTaxRate))
  const [item, setItem] = useState(settings.epoxyItemName)
  const [unit, setUnit] = useState(settings.epoxyUnit)
  const [partNumber, setPartNumber] = useState(settings.epoxyPartNumber)
  const [minimum, setMinimum] = useState(String(settings.epoxyMinimum))
  // Each rule's effect right now, so it is clear what it does.
  const sites = useSites().data ?? []
  const rule = (what: string, now: string, alert: SiteAlert) => (
    <>
      <p>{t(what)}</p>
      <p className='font-medium'>{t(now, { count: sites.filter((s) => s.alerts.includes(alert)).length })}</p>
    </>
  )
  const total = shares.reduce((a, s) => a + (Number(s) || 0), 0)

  const save = useMutation({
    mutationFn: () =>
      settingsApi.updateSettings(
        new UpdateSettingsCommand({
          noProgressDays: Number(noProgress),
          chequeOverdueDays: Number(overdue),
          share60: Number(shares[0]) / 100,
          share80: Number(shares[1]) / 100,
          share90: Number(shares[2]) / 100,
          share100: Number(shares[3]) / 100,
          withholdingTaxRate: Number(taxRate) / 100,
          epoxyItemName: item,
          epoxyUnit: unit,
          epoxyPartNumber: partNumber,
          epoxyMinimum: Number(minimum),
        })
      ),
    onSuccess: () => {
      toast.success(t('common.saved'))
      refresh()
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
      className='grid gap-4 lg:grid-cols-2'
    >
      <fieldset disabled={!isAdmin} className='contents'>
        <Card>
          <CardHeader>
            <WithInfo
              info={
                <>
                  <p>{t('settings.sharesHint')}</p>
                  <p>{t('settings.rulesIntro')}</p>
                </>
              }
            >
              <CardTitle className='text-base'>{t('settings.payments')}</CardTitle>
            </WithInfo>
          </CardHeader>
          <CardContent>
            <FieldGroup className='gap-4'>
              <div className='grid grid-cols-4 gap-2'>
                {[60, 80, 90, 100].map((stage, i) => (
                  <Field key={stage}>
                    <FieldLabel htmlFor={`share${stage}`}>{stage}%</FieldLabel>
                    <NumberField
                      id={`share${stage}`}
                      min={0}
                      max={100}
                      step={0.01}
                      value={numValue(shares[i])}
                      onValueChange={(next) => setShares((s) => s.map((v, j) => (j === i ? text(next) : v)))}
                    />
                  </Field>
                ))}
              </div>
              {total !== 100 && <p className='text-xs text-destructive'>{t('settings.sharesTotal', { total })}</p>}
              <Field>
                <WithInfo info={t('settings.taxRateHint')}><FieldLabel htmlFor='taxRate'>{t('settings.taxRate')}</FieldLabel></WithInfo>
                <NumberField id='taxRate' min={0} max={100} step={0.01} className='w-32' value={numValue(taxRate)} onValueChange={(v) => setTaxRate(text(v))} />
              </Field>
              <Field>
                <WithInfo info={rule('settings.chequeOverdueHint', 'settings.nowOverdue', SiteAlert.ChequeOverdue)}>
                  <FieldLabel htmlFor='overdue'>{t('settings.chequeOverdue')}</FieldLabel>
                </WithInfo>
                <NumberField id='overdue' min={1} max={3650} step={1} className='w-32' readOnly={!isAdmin} value={numValue(overdue)} onValueChange={(v) => setOverdue(text(v))} />
              </Field>
              <Field>
                <WithInfo info={rule('settings.noProgressHint', 'settings.nowNoProgress', SiteAlert.NoProgress)}>
                  <FieldLabel htmlFor='noProgress'>{t('settings.noProgress')}</FieldLabel>
                </WithInfo>
                <NumberField id='noProgress' min={1} max={3650} step={1} className='w-32' readOnly={!isAdmin} value={numValue(noProgress)} onValueChange={(v) => setNoProgress(text(v))} />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-base'>{t('nav.epoxy')}</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup className='gap-4'>
              <div className='grid grid-cols-2 gap-2'>
                <Field>
                  <FieldLabel htmlFor='item'>{t('settings.itemName')}</FieldLabel>
                  <Input id='item' value={item} onChange={(e) => setItem(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor='unit'>{t('settings.unit')}</FieldLabel>
                  <Input id='unit' value={unit} onChange={(e) => setUnit(e.target.value)} />
                </Field>
              </div>
              <Field>
                <WithInfo info={t('settings.partNumberHint')}><FieldLabel htmlFor='partNumber'>{t('settings.partNumber')}</FieldLabel></WithInfo>
                <Input id='partNumber' dir='ltr' className='w-32 rtl:text-right' value={partNumber} onChange={(e) => setPartNumber(e.target.value)} />
              </Field>
              <Field>
                <WithInfo info={t('settings.minimumHint')}><FieldLabel htmlFor='minimum'>{t('settings.minimum')}</FieldLabel></WithInfo>
                <NumberField id='minimum' min={0} step={0.001} className='w-32' value={numValue(minimum)} onValueChange={(v) => setMinimum(text(v))} />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      </fieldset>

      {isAdmin && (
        <div className='lg:col-span-2'>
          <Button type='submit' disabled={save.isPending || total !== 100} className='w-full sm:w-auto'>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </div>
      )}
    </form>
  )
}
