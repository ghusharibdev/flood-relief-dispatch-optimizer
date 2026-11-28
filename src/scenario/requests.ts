import { priorities, type DeliveryRequest } from '../dispatch/types.ts'

export type RequestDraft = Pick<DeliveryRequest, 'label' | 'nodeId' | 'kits' | 'priority'>
export const maxPendingRequests = 10
export const maxRequestLabelLength = 80
export const requestLabelKey = (label: string) => label.trim().toLocaleLowerCase('en')

export function validKitQuantity(kits: number) {
  return Number.isSafeInteger(kits) && kits > 0
}

export function validDraft(draft: RequestDraft) {
  return draft.label.trim().length > 0 && draft.label.length <= maxRequestLabelLength &&
    validKitQuantity(draft.kits) && priorities.includes(draft.priority)
}
