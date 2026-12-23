import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { sitesApi } from '@/lib/api'
import { today } from '@/lib/format'
import { useSettings } from '@/lib/queries'
import { PrintShell } from './print-shell'
import {
  ElectricalLetter,
  StoreIssueRequest,
  WarrantyCertificate,
} from './site-document-forms'
import { addresseeOf, missingFor } from './site-documents'

const route = getRouteApi('/_print/print/site-document')

const titles = {
  'store-issue': 'طلب صرف بضاعة',
  electrical: 'متطلبات الكهرباء',
  warranty: 'شهادة ضمان',
}

/** One of a site's papers, ready to print, or what the site still needs before it can be. */
export function SiteDocumentPage() {
  const { t } = useTranslation()
  const { site: id, doc } = route.useSearch()
  const site = useQuery({ queryKey: ['site', id], queryFn: () => sitesApi.getSite(id) })
  const settings = useSettings()
  const missing = site.data ? missingFor(doc, site.data) : []
  const ready = site.data && settings.data && missing.length === 0

  return (
    <PrintShell
      loading={site.isLoading || settings.isLoading}
      title={ready ? `${titles[doc]} - ${addresseeOf(site.data)}` : undefined}
      empty={
        <>
          <p>{t('documents.notReady')}</p>
          <p className='mt-1'>{missing.map((m) => t(`documents.missing.${m}`)).join(' · ')}</p>
        </>
      }
    >
      {ready &&
        (doc === 'store-issue' ? (
          <StoreIssueRequest site={site.data} settings={settings.data} date={today()} />
        ) : doc === 'electrical' ? (
          <ElectricalLetter site={site.data} date={today()} />
        ) : (
          <WarrantyCertificate site={site.data} />
        ))}
    </PrintShell>
  )
}
