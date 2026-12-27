import { FileText, Printer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { type SiteDto } from '@/web-api-client'
import { Button } from '@/components/ui/button'
import { useFlow } from '@/features/flows/flow-store'
import { missingFor, siteDocumentUrl } from '@/features/print/site-documents'
import { type FactKey, missingCables, needsLetter } from './journey'

/** A cable the inspection did not find: the electricity and earthing letter to the hospital, or what it still lacks. */
export function LetterPrompt({ site, canEdit }: { site: SiteDto; canEdit: boolean }) {
  const { t } = useTranslation()
  const { start } = useFlow()
  if (!needsLetter(site)) return null
  const missing = missingFor('electrical', site) as FactKey[]
  return (
    <div className='rounded-2xl border border-warning/40 bg-warning/10 p-3'>
      <p className='flex gap-2 text-sm'>
        <FileText className='mt-0.5 size-4 shrink-0 text-warning-foreground' />
        {t(`inspection.letterNeeded.${missingCables(site)}`)}
      </p>
      {missing.length === 0 ? (
        <Button asChild size='sm' variant='outline' className='mt-2 rounded-full'>
          <a href={siteDocumentUrl(site.id, 'electrical')} target='_blank' rel='noreferrer'>
            <Printer />
            {t('inspection.printLetter')}
          </a>
        </Button>
      ) : (
        canEdit && (
          <Button size='sm' variant='outline' className='mt-2 rounded-full' onClick={() => start({ kind: 'facts', siteId: site.id, facts: missing })}>
            {t('inspection.fillLetter')}
          </Button>
        )
      )}
    </div>
  )
}
