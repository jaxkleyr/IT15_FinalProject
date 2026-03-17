/**
 * PayMongo helper for POS and Subscription & Billing.
 * Uses the main ASP.NET backend (poseraApiService).
 * - POS: /api/paymongo/pos-checkout
 * - Subscription: /api/paymongo/subscription-checkout (same flow as cashier).
 */
import { poseraApiService } from './poseraApiService'

export const paymongoService = {
  /**
   * Start a sandbox PayMongo checkout for POS.
   * @param {number} amount - Amount in PHP
   * @param {'GCASH'} method
   * @param {{ phone?: string }} [options] - Optional customer info (e.g. GCash mobile number)
   * @returns {Promise<{ paymentIntentId: string, redirectUrl?: string }>}
   */
  async startPosCheckout(amount, method, options = {}) {
    const mapped = 'gcash' // currently only GCash is wired through PayMongo
    const body = {
      amount: Number(amount) || 0,
      method: mapped,
      description: 'POS transaction',
      phone: options.phone || undefined,
    }
    const res = await poseraApiService.post('/api/paymongo/pos-checkout', body)
    if (!res.ok) {
      throw new Error(res.message || res.data?.message || 'Failed to start PayMongo checkout.')
    }
    return res.data || {}
  },

  /**
   * Start PayMongo checkout for subscription upgrade (same flow as cashier).
   * @param {number} planId - Subscription plan ID
   * @param {number} amount - Amount in PHP (plan price)
   * @param {'gcash'|'paymaya'} method
   * @param {{ phone?: string }} [options] - Optional GCash mobile number
   * @returns {Promise<{ paymentIntentId: string, redirectUrl?: string, planId: number, amount: number }>}
   */
  async startSubscriptionCheckout(planId, amount, method = 'gcash', options = {}) {
    const body = {
      planId: Number(planId),
      method: (method || 'gcash').toLowerCase(),
      phone: options.phone || undefined,
    }
    const res = await poseraApiService.post('/api/paymongo/subscription-checkout', body)
    if (!res.ok) {
      throw new Error(res.message || res.data?.message || 'Failed to start PayMongo subscription checkout.')
    }
    return res.data || {}
  },
}

