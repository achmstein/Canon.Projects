import { create } from 'zustand'
import { PaymentAction, PaymentStatus, PaymentTrack, type SiteDto, StageBlocker } from '@/web-api-client'
import { chequeShare, type FactKey, type WorkStep } from '@/features/sites/journey'

/**
 * A short guided job. Any page can start one; the flow host (in the layout) shows it, so a flow can
 * end by offering the next one.
 */
export type Flow =
  | { kind: 'newSite'; contractorId?: string }
  | { kind: 'cheque'; siteId: string; track: PaymentTrack; stage: number; action: PaymentAction.Request | PaymentAction.Pay }
  | { kind: 'handover'; siteId: string }
  | { kind: 'dues'; siteId: string }
  /** Several contracts waiting on their dues, answered on one screen: one site of each, to record it on. */
  | { kind: 'duesCatchUp'; contracts: { siteId: string; contractNumber?: string; siteName?: string; count: number }[] }
  | { kind: 'facts'; siteId: string; facts: FactKey[] }
  /** The air conditioning supplier's invoice, once its first cheque is due. */
  | { kind: 'acInvoice'; siteId: string }
  /** One of the site's steps, asking for whatever it still lacks. */
  | { kind: 'step'; siteId: string; step: WorkStep }

export type SiteTab = 'steps' | 'money' | 'documents'

type FlowState = {
  flow?: Flow
  /** Changes with every flow started, so starting the same flow again starts it afresh. */
  key: number
  /** The site whose page opens once the guide is left: a new one, which has not been seen yet. */
  landOn?: string
  setLandOn: (siteId?: string) => void
  /** The part of the site's page that is shown. */
  siteTab: SiteTab
  setSiteTab: (tab: SiteTab) => void
  start: (flow: Flow) => void
  close: () => void
}

export const useFlow = create<FlowState>()((set) => ({
  flow: undefined,
  key: 0,
  landOn: undefined,
  setLandOn: (landOn) => set({ landOn }),
  siteTab: 'steps',
  setSiteTab: (siteTab) => set({ siteTab }),
  // The preparation takes weeks, so it is a list on the site's page to tick off, not questions in a row.
  start: (flow) =>
    set((s) =>
      flow.kind === 'step' && flow.step === 'preparation' ? { flow: undefined, landOn: flow.siteId, siteTab: 'steps' } : { flow, key: s.key + 1 }
    ),
  close: () => set({ flow: undefined }),
}))

/** The words on a button that starts a flow. */
export const startText = (flow: Flow): [key: string, values: { stage: number | '' }] => [
  `flow.start.${flow.kind === 'step' ? flow.step : isAcCheque(flow) ? 'acCheque' : flow.kind}`,
  { stage: 'stage' in flow ? chequeShare(flow.track, flow.stage) : '' },
]

export const isAcCheque = (flow: Flow) => flow.kind === 'cheque' && flow.track === PaymentTrack.AirConditioning

/** The air conditioning supplier's cheque that can be requested now, or the value it is worked out from while that is not known. */
export function dueAcCheque(site: SiteDto): Flow | undefined {
  const current = site.acSupplier ? site.acPayments.find((p) => p.status !== PaymentStatus.Paid) : undefined
  if (current?.status !== PaymentStatus.NotRequested || current.blocker !== StageBlocker.None) return undefined
  if (!current.amountKnown) return { kind: 'acInvoice', siteId: site.id }
  return { kind: 'cheque', siteId: site.id, track: PaymentTrack.AirConditioning, stage: current.stage, action: PaymentAction.Request }
}

/**
 * What to do next on a site, as a flow, when there is something the user can do now: request a
 * cheque that is due, record what it waits for (inspection, drawings, contractor and estimate, installation), confirm
 * the hand-over, record the contract dues or the A/C installation.
 * While a cheque is with others, the work on the site goes on: the preparation, the entry of the device, the installation, then the hand-over.
 * Nothing when the site only waits on others (the two months) or is settled.
 */
export function suggestFor(site: SiteDto): Flow | undefined {
  const tracks = [
    { track: PaymentTrack.Contractor, payments: site.payments },
    ...(site.acSupplier ? [{ track: PaymentTrack.AirConditioning, payments: site.acPayments }] : []),
  ]
  for (const { track, payments } of tracks) {
    const current = payments.find((p) => p.status !== PaymentStatus.Paid)
    if (!current || current.status !== PaymentStatus.NotRequested) continue
    switch (current.blocker) {
      case StageBlocker.None:
        if (track === PaymentTrack.AirConditioning) return dueAcCheque(site)
        return { kind: 'cheque', siteId: site.id, track, stage: current.stage, action: PaymentAction.Request }
      case StageBlocker.NotDelivered:
      case StageBlocker.NotDrawn:
      case StageBlocker.NoEstimate:
        return workFlow(site)
      case StageBlocker.FundsNotReceived:
        return { kind: 'dues', siteId: site.id }
      case StageBlocker.NotInstalled:
        // Part of the preparation: asked with it while that is open.
        return site.preparationPassed ? { kind: 'facts', siteId: site.id, facts: ['acInstalledOn'] } : workFlow(site)
    }
  }
  return workFlow(site)
}

/** The work on the site, whatever its cheques wait for: the first step not done yet, up to the hand-over. */
export function workFlow(site: SiteDto): Flow | undefined {
  if (site.isDelivered) return undefined
  const step = (step: WorkStep): Flow => ({ kind: 'step', siteId: site.id, step })
  if (!site.inspectionPassed) return step('inspection')
  if (!site.drawingsPassed) return step('drawings')
  if (!site.contractPassed) return step('contract')
  if (!site.preparationPassed) return step('preparation')
  if (!site.entryPassed) return step('entry')
  return site.installationPassed ? { kind: 'handover', siteId: site.id } : step('installation')
}
