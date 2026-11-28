import type { UnservedReason } from '../dispatch/types'

export const distance = (meters: number) => `${new Intl.NumberFormat('en').format(meters)} m`
export const signedDistance = (meters: number) => `${meters > 0 ? '+' : '−'}${distance(Math.abs(meters))}`

export const reasonLabels: Record<UnservedReason, string> = {
  unreachable: 'Unreachable on open roads',
  stock: 'Insufficient onboard stock',
  deferred: 'Deferred by the selected plan',
}
