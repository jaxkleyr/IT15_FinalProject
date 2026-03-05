/**
 * PayMongo POS helper.
 * Uses the main ASP.NET backend (poseraApiService) and calls /api/paymongo/pos-checkout.
 * This wraps:
 *  - payment_intents
 *  - payment_methods (gcash/paymaya)
 *  - attach
 * and returns a redirectUrl for the cashier UI.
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
}

