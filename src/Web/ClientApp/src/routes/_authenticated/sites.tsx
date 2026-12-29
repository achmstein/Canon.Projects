import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { EpoxySupply, SiteAlert } from '@/web-api-client'
import { Sites } from '@/features/sites'

export const Route = createFileRoute('/_authenticated/sites')({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    contractor: z.string().optional().catch(undefined),
    alert: z.enum(SiteAlert).optional().catch(undefined),
    /** Sites that use epoxy, whoever supplies it; or by who does, None being those without. */
    epoxy: z.union([z.literal('used'), z.enum(EpoxySupply)]).optional().catch(undefined),
    view: z.enum(['waiting', 'followUp', 'completed']).optional().catch(undefined),
    /** Only sites with a cheque paid this month (from the Reports tile). */
    paid: z.enum(['month']).optional().catch(undefined),
  }),
  component: Sites,
})
