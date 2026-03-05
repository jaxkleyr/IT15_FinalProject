/**
 * Subscription & Billing routes with PayPal API integration.
 * Uses PayPal REST API v2 (create order, capture). Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET (or PAYPAL_SANDBOX_* for sandbox).
 */
import { Router } from 'express'
import { getDb } from '../db/database.js'

const router = Router()
const COMPANY_ID = 1

function getCompanyId(req) {
  const h = req.headers
  return Number(h['x-company-id'] || h['X-Company-Id'] || h['x-tenant-id']) || COMPANY_ID
}

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID || ''
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || ''
const PAYPAL_SANDBOX = process.env.PAYPAL_SANDBOX !== 'false'
const PAYPAL_BASE = PAYPAL_SANDBOX ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com'

async function getPayPalAccessToken() {
  const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64')
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${auth}`,
    },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`PayPal auth failed: ${res.status} ${err}`)
  }
  const data = await res.json()
  return data.access_token
}

router.use((req, res, next) => {
  try {
    getDb()
    next()
  } catch (e) {
    return res.status(503).json({ error: 'Database unavailable.' })
  }
})

// GET current subscription for company (for Subscription & Billing module)
function handleGetCurrent(req, res) {
  try {
    const db = getDb()
    const companyId = getCompanyId(req) || Number(req.query.companyId)
    const row = db.prepare(`
      SELECT s.subscription_id AS subscriptionId, s.plan_id AS planId, s.start_date AS startDate, s.end_date AS endDate, s.payment_method AS paymentMethod, s.status,
             p.plan_name AS planName, p.price AS planPrice, p.duration_days AS durationDays, p.enabled_modules AS enabledModules
      FROM subscriptions s
      JOIN subscription_plans p ON s.plan_id = p.plan_id
      WHERE s.company_id = ? AND (s.status = 'active' OR s.status = 'Active')
      ORDER BY s.start_date DESC LIMIT 1
    `).get(companyId)
    db.close()
    if (!row) {
      return res.json({
        subscriptionId: null,
        planId: null,
        planName: 'No plan',
        planPrice: 0,
        priceDisplay: '₱0',
        status: 'inactive',
        renewalDate: null,
        features: [],
        limits: { products: '0', employees: '0', storage: '0' },
      })
    }
    const renewalDate = row.endDate || row.startDate
    res.json({
      subscriptionId: row.subscriptionId,
      planId: row.planId,
      planName: row.planName || '',
      planPrice: row.planPrice ?? 0,
      priceDisplay: `₱${Number(row.planPrice || 0).toLocaleString('en-PH', { minimumFractionDigits: 0 })}/mo`,
      status: (row.status || 'active').toLowerCase(),
      renewalDate,
      startDate: row.startDate,
      endDate: row.endDate,
      paymentMethod: row.paymentMethod || 'card',
      features: (row.enabledModules || '').split(',').filter(Boolean).map(m => m.trim()),
      limits: { products: 'Unlimited', employees: '10', storage: '50 GB' },
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
router.get('/subscription/current', handleGetCurrent)
router.get('/subscriptions/current', handleGetCurrent)

// GET subscription plans (for upgrade options)
function handleGetPlans(req, res) {
  try {
    const db = getDb()
    const activeOnly = req.query.activeOnly !== 'false'
    const rows = db.prepare(`
      SELECT plan_id AS planId, plan_name AS planName, price, duration_days AS durationDays, enabled_modules AS enabledModules, is_active AS isActive
      FROM subscription_plans
      ${activeOnly ? 'WHERE is_active = 1' : ''}
      ORDER BY price ASC
    `).all()
    db.close()
    res.json(rows.map(r => ({
      planId: r.planId,
      planName: r.planName,
      price: r.price,
      durationDays: r.durationDays,
      enabledModules: (r.enabledModules || '').split(',').filter(Boolean).map(m => m.trim()),
      isActive: r.isActive === 1,
    })))
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
router.get('/subscription/plans', handleGetPlans)
router.get('/subscriptionplans', (req, res) => {
  req.query.activeOnly = req.query.activeOnly ?? 'true'
  return handleGetPlans(req, res)
})

// GET subscription / payment history
function handleGetHistory(req, res) {
  try {
    const db = getDb()
    const companyId = getCompanyId(req) || Number(req.query.companyId)
    const payments = db.prepare(`
      SELECT sp.payment_id, sp.amount, sp.currency, sp.payment_method AS paymentMethod, sp.paypal_order_id AS paypalOrderId, sp.status, sp.created_at AS createdAt,
             s.subscription_id AS subscriptionId, p.plan_name AS planName, p.price AS planPrice
      FROM subscription_payments sp
      LEFT JOIN subscriptions s ON sp.subscription_id = s.subscription_id
      LEFT JOIN subscription_plans p ON s.plan_id = p.plan_id
      WHERE sp.company_id = ?
      ORDER BY sp.created_at DESC
    `).all(companyId)
    const subs = db.prepare(`
      SELECT s.subscription_id AS subscriptionId, s.start_date AS startDate, s.end_date AS endDate, s.status, p.plan_name AS planName, p.price AS planPrice
      FROM subscriptions s
      JOIN subscription_plans p ON s.plan_id = p.plan_id
      WHERE s.company_id = ?
      ORDER BY s.start_date DESC
    `).all(companyId)
    db.close()
    const list = payments.length
      ? payments.map(p => ({
          subscriptionId: p.subscriptionId,
          planName: p.planName,
          planPrice: p.planPrice,
          amount: p.amount,
          paymentMethod: p.paymentMethod || 'card',
          paypalOrderId: p.paypalOrderId,
          status: p.status || 'completed',
          date: p.createdAt,
        }))
      : subs.map(s => ({
          subscriptionId: s.subscriptionId,
          planName: s.planName,
          planPrice: s.planPrice,
          amount: s.planPrice,
          paymentMethod: 'card',
          status: (s.status || 'active').toLowerCase(),
          date: s.startDate,
        }))
    res.json(list)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
router.get('/subscription/history', handleGetHistory)
router.get('/subscriptions/history', handleGetHistory)

// POST create subscription (after PayPal capture or direct)
function handlePostSubscription(req, res) {
  try {
    const db = getDb()
    const companyId = getCompanyId(req) || req.body.companyId
    const { planId, paymentMethod, paypalOrderId, paypalSubscriptionId } = req.body
    const plan = db.prepare('SELECT plan_id, plan_name, price, duration_days FROM subscription_plans WHERE plan_id = ? AND (is_active = 1 OR is_active IS NULL)').get(planId)
    if (!plan) {
      db.close()
      return res.status(400).json({ error: 'Invalid plan' })
    }
    const startDate = new Date().toISOString().slice(0, 10)
    const endDate = new Date(Date.now() + (plan.duration_days || 30) * 86400000).toISOString().slice(0, 10)
    db.prepare('UPDATE subscriptions SET status = ? WHERE company_id = ?').run('inactive', companyId)
    const run = db.prepare(`
      INSERT INTO subscriptions (company_id, plan_id, start_date, end_date, payment_method, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `).run(companyId, planId, startDate, endDate, paymentMethod || 'paypal')
    const subId = run.lastInsertRowid
    db.prepare(`
      INSERT INTO subscription_payments (company_id, subscription_id, amount, currency, payment_method, paypal_order_id, status)
      VALUES (?, ?, ?, 'PHP', ?, ?, 'completed')
    `).run(companyId, subId, plan.price, paymentMethod || 'paypal', paypalOrderId || paypalSubscriptionId || null)
    db.close()
    res.status(201).json({ subscriptionId: subId, planId, startDate, endDate })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
router.post('/subscription', handlePostSubscription)
router.post('/subscriptions', handlePostSubscription)

// POST create PayPal order (returns orderId for client-side approval)
router.post('/billing/create-paypal-order', async (req, res) => {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) {
    return res.status(503).json({ error: 'PayPal not configured. Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET.' })
  }
  try {
    const companyId = getCompanyId(req) || req.body.companyId
    const { planId, amount, currency = 'PHP' } = req.body
    const db = getDb()
    let planPrice = amount
    if (planId != null) {
      const plan = db.prepare('SELECT plan_id, price FROM subscription_plans WHERE plan_id = ?').get(planId)
      if (plan) planPrice = plan.price
    }
    db.close()
    const accessToken = await getPayPalAccessToken()
    const orderPayload = {
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: currency,
          value: String(Number(planPrice).toFixed(2)),
        },
        description: planId != null ? `Subscription plan ${planId}` : 'Subscription payment',
      }],
    }
    const createRes = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(orderPayload),
    })
    if (!createRes.ok) {
      const err = await createRes.text()
      throw new Error(`PayPal create order failed: ${createRes.status} ${err}`)
    }
    const order = await createRes.json()
    res.status(201).json({
      orderId: order.id,
      amount: planPrice,
      currency,
      planId: planId ?? null,
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// POST capture PayPal order and create subscription + payment record
router.post('/billing/capture-paypal-order', async (req, res) => {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) {
    return res.status(503).json({ error: 'PayPal not configured.' })
  }
  try {
    const companyId = getCompanyId(req) || req.body.companyId
    const { orderId, planId } = req.body
    if (!orderId) {
      return res.status(400).json({ error: 'orderId required' })
    }
    const accessToken = await getPayPalAccessToken()
    const captureRes = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: '{}',
    })
    if (!captureRes.ok) {
      const err = await captureRes.text()
      return res.status(400).json({ error: `PayPal capture failed: ${err}` })
    }
    const captureData = await captureRes.json()
    const payerId = captureData.payer?.payer_id ?? ''
    const amount = captureData.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value
    const db = getDb()
    const plan = planId != null
      ? db.prepare('SELECT plan_id, plan_name, price, duration_days FROM subscription_plans WHERE plan_id = ?').get(planId)
      : null
    const planPrice = plan ? plan.price : (amount ? Number(amount) : 0)
    const pid = plan?.plan_id ?? null
    const startDate = new Date().toISOString().slice(0, 10)
    const durationDays = plan?.duration_days ?? 30
    const endDate = new Date(Date.now() + durationDays * 86400000).toISOString().slice(0, 10)
    db.prepare('UPDATE subscriptions SET status = ? WHERE company_id = ?').run('inactive', companyId)
    const run = db.prepare(`
      INSERT INTO subscriptions (company_id, plan_id, start_date, end_date, payment_method, status)
      VALUES (?, ?, ?, ?, 'paypal', 'active')
    `).run(companyId, pid, startDate, endDate)
    const subId = run.lastInsertRowid
    db.prepare(`
      INSERT INTO subscription_payments (company_id, subscription_id, amount, currency, payment_method, paypal_order_id, paypal_payer_id, status)
      VALUES (?, ?, ?, 'PHP', 'paypal', ?, ?, 'completed')
    `).run(companyId, subId, planPrice, orderId, payerId)
    db.close()
    res.json({
      ok: true,
      subscriptionId: subId,
      orderId,
      amount: planPrice,
      message: 'Payment captured and subscription activated.',
    })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

export default router
