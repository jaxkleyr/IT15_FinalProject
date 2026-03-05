/* ============================================================
 * FILE: analyticsEngine.js
 * PURPOSE: Client-side analytics engine for risk scoring,
 *          time-series forecasting, dynamic pricing, and
 *          inventory demand projections used across the POS UI.
 * ============================================================ */

// This module exposes pure calculation helpers that operate on
// plain data objects/arrays so they can be reused by any view
// (dashboards, detail panes, admin tools, etc.) without having
// any React or DOM dependencies.

// ============================================================
// 1. WEIGHTED SCORING MODEL
// ============================================================

/**
 * Calculate a weighted risk score for a product.
 * Uses multiple factors with configurable weights.
 *
 * @param {Object} factors
 * @param {number} factors.daysToExpiry - Days until product expires
 * @param {number} factors.stockRemaining - Units in stock
 * @param {number} factors.dailyDemandRate - Average units sold per day
 * @param {number} factors.unitCost - Cost per unit (₱)
 * @param {number} factors.categoryDemandTrend - Category trend (-1 to 1, negative = declining)
 * @param {Object} [weights] - Custom weight overrides (each 0-1, sum should be ~1)
 * @returns {{ score: number, breakdown: Object, level: string }}
 */
export function calculateWeightedRiskScore(factors, weights = {}) {
  const {
    daysToExpiry = 30,
    stockRemaining = 0,
    dailyDemandRate = 1,
    unitCost = 100,
    categoryDemandTrend = 0,
  } = factors

  // Default weights (tuned for beauty/cosmetics retail)
  const w = {
    expiryUrgency: weights.expiryUrgency ?? 0.35,
    overstock: weights.overstock ?? 0.25,
    demandVelocity: weights.demandVelocity ?? 0.20,
    financialExposure: weights.financialExposure ?? 0.10,
    trendFactor: weights.trendFactor ?? 0.10,
  }

  // --- Factor 1: Expiry Urgency (0-100) ---
  // Exponential urgency as expiry approaches
  let expiryScore
  if (daysToExpiry <= 0) expiryScore = 100
  else if (daysToExpiry <= 3) expiryScore = 95
  else if (daysToExpiry <= 7) expiryScore = 85
  else if (daysToExpiry <= 14) expiryScore = 70
  else if (daysToExpiry <= 30) expiryScore = 50 - ((daysToExpiry - 14) / 16) * 20
  else expiryScore = Math.max(0, 30 - (daysToExpiry - 30))

  // --- Factor 2: Overstock Score (0-100) ---
  // How much stock exceeds what can be sold before expiry
  const canSellBeforeExpiry = dailyDemandRate * Math.max(0, daysToExpiry)
  const overstockRatio = canSellBeforeExpiry > 0
    ? Math.max(0, (stockRemaining - canSellBeforeExpiry) / stockRemaining)
    : 1
  const overstockScore = Math.min(100, overstockRatio * 100)

  // --- Factor 3: Demand Velocity Score (0-100) ---
  // Low demand = higher risk
  const daysToSellAll = dailyDemandRate > 0 ? stockRemaining / dailyDemandRate : 999
  let demandScore
  if (dailyDemandRate <= 0) demandScore = 100
  else if (daysToSellAll > daysToExpiry * 2) demandScore = 90
  else if (daysToSellAll > daysToExpiry) demandScore = 70
  else if (daysToSellAll > daysToExpiry * 0.5) demandScore = 40
  else demandScore = 10

  // --- Factor 4: Financial Exposure (0-100) ---
  // Higher cost = higher risk
  const totalExposure = stockRemaining * unitCost
  let financialScore
  if (totalExposure >= 10000) financialScore = 100
  else if (totalExposure >= 5000) financialScore = 80
  else if (totalExposure >= 2000) financialScore = 60
  else if (totalExposure >= 500) financialScore = 30
  else financialScore = 10

  // --- Factor 5: Category Trend (0-100) ---
  // Declining trend = higher risk
  const trendScore = Math.max(0, Math.min(100, 50 - (categoryDemandTrend * 50)))

  // --- Calculate weighted total ---
  const weightedScore = Math.round(
    expiryScore * w.expiryUrgency +
    overstockScore * w.overstock +
    demandScore * w.demandVelocity +
    financialScore * w.financialExposure +
    trendScore * w.trendFactor
  )

  const finalScore = Math.min(100, Math.max(0, weightedScore))

  // --- Determine risk level ---
  let level
  if (finalScore >= 80) level = 'Critical'
  else if (finalScore >= 60) level = 'High'
  else if (finalScore >= 40) level = 'Medium'
  else level = 'Low'

  return {
    score: finalScore,
    level,
    breakdown: {
      expiryUrgency: { raw: Math.round(expiryScore), weighted: Math.round(expiryScore * w.expiryUrgency), weight: w.expiryUrgency },
      overstock: { raw: Math.round(overstockScore), weighted: Math.round(overstockScore * w.overstock), weight: w.overstock },
      demandVelocity: { raw: Math.round(demandScore), weighted: Math.round(demandScore * w.demandVelocity), weight: w.demandVelocity },
      financialExposure: { raw: Math.round(financialScore), weighted: Math.round(financialScore * w.financialExposure), weight: w.financialExposure },
      trendFactor: { raw: Math.round(trendScore), weighted: Math.round(trendScore * w.trendFactor), weight: w.trendFactor },
    },
    suggestedAction: getSuggestedAction(finalScore, daysToExpiry),
    daysToSellAll: Math.round(daysToSellAll),
    willExpireBeforeSold: daysToSellAll > daysToExpiry,
    estimatedLoss: Math.round(Math.max(0, stockRemaining - canSellBeforeExpiry) * unitCost),
  }
}

function getSuggestedAction(score, daysToExpiry) {
  if (daysToExpiry <= 0) return 'Dispose Immediately'
  if (score >= 85) return 'Emergency Clearance'
  if (score >= 70) return 'Aggressive Discount'
  if (score >= 50) return 'Request Discount'
  if (score >= 30) return 'Monitor Closely'
  return 'Monitor'
}

// ============================================================
// 2. TIME-SERIES ANALYSIS
// ============================================================

/**
 * Simple Moving Average (SMA) calculation.
 */
export function simpleMovingAverage(data, windowSize = 7) {
  if (data.length < windowSize) return data.map((v) => v)
  const result = []
  for (let i = 0; i < data.length; i++) {
    if (i < windowSize - 1) {
      result.push(null)
    } else {
      const window = data.slice(i - windowSize + 1, i + 1)
      result.push(window.reduce((s, v) => s + v, 0) / windowSize)
    }
  }
  return result
}

/**
 * Exponential Moving Average (EMA) — gives more weight to recent data.
 */
export function exponentialMovingAverage(data, windowSize = 7) {
  if (data.length === 0) return []
  const k = 2 / (windowSize + 1)
  const result = [data[0]]
  for (let i = 1; i < data.length; i++) {
    result.push(data[i] * k + result[i - 1] * (1 - k))
  }
  return result
}

/**
 * Calculate trend direction and strength using linear regression.
 * Returns { slope, intercept, r2, direction, strength }
 */
export function calculateTrend(data) {
  const n = data.length
  if (n < 2) return { slope: 0, intercept: data[0] || 0, r2: 0, direction: 'stable', strength: 0 }

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0
  for (let i = 0; i < n; i++) {
    sumX += i
    sumY += data[i]
    sumXY += i * data[i]
    sumX2 += i * i
    sumY2 += data[i] * data[i]
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
  const intercept = (sumY - slope * sumX) / n

  // R-squared (coefficient of determination)
  const meanY = sumY / n
  let ssRes = 0, ssTot = 0
  for (let i = 0; i < n; i++) {
    const predicted = intercept + slope * i
    ssRes += (data[i] - predicted) ** 2
    ssTot += (data[i] - meanY) ** 2
  }
  const r2 = ssTot > 0 ? 1 - (ssRes / ssTot) : 0

  // Determine direction
  const avgValue = meanY || 1
  const normalizedSlope = slope / avgValue // Normalize by average
  let direction, strength
  if (Math.abs(normalizedSlope) < 0.01) {
    direction = 'stable'
    strength = 0
  } else if (normalizedSlope > 0) {
    direction = 'increasing'
    strength = Math.min(1, normalizedSlope * 10)
  } else {
    direction = 'decreasing'
    strength = Math.min(1, Math.abs(normalizedSlope) * 10)
  }

  return { slope: Math.round(slope * 100) / 100, intercept: Math.round(intercept * 100) / 100, r2: Math.round(r2 * 1000) / 1000, direction, strength: Math.round(strength * 100) / 100 }
}

/**
 * Forecast future values using linear regression.
 */
export function forecastLinear(data, periodsAhead = 7) {
  const { slope, intercept } = calculateTrend(data)
  const n = data.length
  const forecast = []
  for (let i = 0; i < periodsAhead; i++) {
    forecast.push(Math.max(0, Math.round(intercept + slope * (n + i))))
  }
  return forecast
}

/**
 * Detect seasonality patterns (simple approach: compare same periods).
 */
export function detectSeasonality(data, periodLength = 7) {
  if (data.length < periodLength * 2) return { seasonal: false, pattern: [] }

  const pattern = []
  for (let i = 0; i < periodLength; i++) {
    let sum = 0, count = 0
    for (let j = i; j < data.length; j += periodLength) {
      sum += data[j]
      count++
    }
    pattern.push(count > 0 ? Math.round(sum / count) : 0)
  }

  // Check if pattern shows significant variation
  const mean = pattern.reduce((s, v) => s + v, 0) / pattern.length
  const variance = pattern.reduce((s, v) => s + (v - mean) ** 2, 0) / pattern.length
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0

  return { seasonal: cv > 0.15, pattern, coefficientOfVariation: Math.round(cv * 100) / 100 }
}

/**
 * Calculate demand rate (units/day) from historical sales data.
 */
export function calculateDemandRate(salesHistory, recentDays = 14) {
  if (!salesHistory || salesHistory.length === 0) return { dailyRate: 0, weeklyRate: 0, trend: 'stable' }

  const recent = salesHistory.slice(-recentDays)
  const dailyRate = recent.reduce((s, v) => s + v, 0) / recent.length

  const firstHalf = recent.slice(0, Math.floor(recent.length / 2))
  const secondHalf = recent.slice(Math.floor(recent.length / 2))
  const firstAvg = firstHalf.reduce((s, v) => s + v, 0) / (firstHalf.length || 1)
  const secondAvg = secondHalf.reduce((s, v) => s + v, 0) / (secondHalf.length || 1)

  let trend = 'stable'
  if (secondAvg > firstAvg * 1.1) trend = 'increasing'
  else if (secondAvg < firstAvg * 0.9) trend = 'decreasing'

  return {
    dailyRate: Math.round(dailyRate * 100) / 100,
    weeklyRate: Math.round(dailyRate * 7 * 100) / 100,
    trend,
    changePercent: firstAvg > 0 ? Math.round(((secondAvg - firstAvg) / firstAvg) * 100) : 0,
  }
}

// ============================================================
// 3. PRICE ELASTICITY & DYNAMIC PRICING
// ============================================================

/**
 * Calculate price elasticity of demand.
 * Elasticity = (% change in quantity demanded) / (% change in price)
 *
 * |e| > 1 → Elastic (sensitive to price changes)
 * |e| < 1 → Inelastic (not sensitive)
 * |e| = 1 → Unit elastic
 */
export function calculatePriceElasticity(oldPrice, newPrice, oldQuantity, newQuantity) {
  if (oldPrice === 0 || oldQuantity === 0) return { elasticity: 0, type: 'undefined' }

  const pctPriceChange = (newPrice - oldPrice) / oldPrice
  const pctQtyChange = (newQuantity - oldQuantity) / oldQuantity

  if (Math.abs(pctPriceChange) < 0.001) return { elasticity: 0, type: 'no_change' }

  const elasticity = pctQtyChange / pctPriceChange

  let type
  const absE = Math.abs(elasticity)
  if (absE > 1.5) type = 'highly_elastic'
  else if (absE > 1) type = 'elastic'
  else if (absE > 0.5) type = 'unit_elastic'
  else type = 'inelastic'

  return { elasticity: Math.round(elasticity * 100) / 100, type }
}

/**
 * Generate dynamic pricing recommendation.
 * Uses demand data, market comparison, elasticity, and business rules.
 */
export function generatePricingRecommendation({
  productName,
  currentPrice,
  costPrice,
  salesLast30Days,
  stockRemaining,
  daysToExpiry = null,
  marketAvgPrice = null,
  competitorPrices = [],
  historicalPriceChanges = [],
}) {
  const dailySales = salesLast30Days / 30
  const currentMargin = currentPrice > 0 ? ((currentPrice - costPrice) / currentPrice) * 100 : 0

  let suggestedPrice = currentPrice
  let confidence = 50
  let reason = ''
  let source = 'Sales Trend'
  let priority = 'Low'

  // --- Rule 1: Expiry-based markdown ---
  if (daysToExpiry !== null && daysToExpiry <= 30) {
    const daysToSell = dailySales > 0 ? stockRemaining / dailySales : 999
    if (daysToSell > daysToExpiry) {
      const urgencyFactor = Math.max(0.3, 1 - (daysToExpiry / 30))
      const maxDiscount = Math.min(0.5, urgencyFactor * 0.6)
      suggestedPrice = Math.round(currentPrice * (1 - maxDiscount))
      suggestedPrice = Math.max(suggestedPrice, costPrice * 0.8) // Don't go below 80% of cost
      confidence = 85
      reason = `Expiring in ${daysToExpiry} days with ${stockRemaining} units. ${Math.round(maxDiscount * 100)}% markdown to accelerate sales. Est. loss if unsold: ₱${(stockRemaining * costPrice).toLocaleString()}.`
      source = 'Waste Risk + Expiry Monitoring'
      priority = daysToExpiry <= 7 ? 'Critical' : 'High'
    }
  }

  // --- Rule 2: High-demand price increase ---
  if (dailySales >= 5 && !daysToExpiry) {
    const demandStrength = Math.min(0.15, (dailySales - 5) * 0.01)
    const newPrice = Math.round(currentPrice * (1 + demandStrength))
    if (newPrice > suggestedPrice && newPrice > currentPrice) {
      suggestedPrice = newPrice
      confidence = 70
      reason = `High demand (${salesLast30Days} units/month). ${Math.round(demandStrength * 100)}% increase supported by sales velocity and pricing elasticity analysis.`
      source = 'Sales Trend + Pricing Impact'
      priority = 'Medium'
    }
  }

  // --- Rule 3: Market comparison adjustment ---
  if (marketAvgPrice && marketAvgPrice > 0) {
    const priceDiff = ((currentPrice - marketAvgPrice) / marketAvgPrice) * 100
    if (priceDiff > 15) {
      // Priced significantly above market
      const marketAdjusted = Math.round(marketAvgPrice * 1.05) // 5% above market
      if (marketAdjusted < suggestedPrice) {
        suggestedPrice = marketAdjusted
        confidence = 75
        reason = `Priced ${Math.round(priceDiff)}% above market average (₱${marketAvgPrice.toLocaleString()}). Recommend alignment to market + 5% premium.`
        source = 'Market Price Analysis'
        priority = 'Medium'
      }
    } else if (priceDiff < -10 && dailySales >= 3) {
      // Priced below market with good demand — opportunity to increase
      const marketAdjusted = Math.round(marketAvgPrice * 0.98)
      if (marketAdjusted > suggestedPrice) {
        suggestedPrice = marketAdjusted
        confidence = 65
        reason = `Priced ${Math.round(Math.abs(priceDiff))}% below market (₱${marketAvgPrice.toLocaleString()}). Strong demand supports price increase toward market rate.`
        source = 'Market Price + Sales Trend'
        priority = 'Low'
      }
    }
  }

  // --- Rule 4: Elasticity-based fine tuning ---
  if (historicalPriceChanges.length > 0) {
    const lastChange = historicalPriceChanges[historicalPriceChanges.length - 1]
    const { elasticity, type } = calculatePriceElasticity(
      lastChange.oldPrice, lastChange.newPrice,
      lastChange.oldQuantity, lastChange.newQuantity
    )
    if (type === 'inelastic' && suggestedPrice <= currentPrice) {
      // Product is price-inelastic — can tolerate increase
      suggestedPrice = Math.round(currentPrice * 1.05)
      confidence = Math.max(confidence, 60)
      reason += ` Price elasticity (${elasticity}) indicates low price sensitivity.`
    }
  }

  // Ensure minimum margin
  const minPrice = costPrice * 1.1 // At least 10% margin
  if (suggestedPrice < minPrice) suggestedPrice = Math.round(minPrice)

  const discountPct = currentPrice > 0 ? Math.round(((currentPrice - suggestedPrice) / currentPrice) * 100) : 0
  const estimatedLoss = daysToExpiry && daysToExpiry <= 30
    ? Math.round(Math.max(0, stockRemaining - (dailySales * daysToExpiry)) * costPrice)
    : 0

  return {
    productName,
    currentPrice,
    suggestedPrice,
    discountPct,
    reason: reason || 'No significant pricing action needed at this time.',
    source,
    priority,
    confidence,
    currentMargin: Math.round(currentMargin * 10) / 10,
    projectedMargin: suggestedPrice > 0 ? Math.round(((suggestedPrice - costPrice) / suggestedPrice) * 1000) / 10 : 0,
    estimatedLossIfUnsold: estimatedLoss,
    algorithm: 'Weighted Scoring + Time-Series',
  }
}

// ============================================================
// 4. DEMAND FORECASTING FOR INVENTORY
// ============================================================

/**
 * Generate demand forecast for a product.
 * Combines historical sales, trend analysis, and seasonality.
 */
export function forecastDemand(salesHistory, options = {}) {
  const { forecastDays = 14, productName = '' } = options

  if (!salesHistory || salesHistory.length === 0) {
    return {
      productName,
      dailyForecast: new Array(forecastDays).fill(0),
      totalForecast: 0,
      confidence: 0,
      trend: 'insufficient_data',
    }
  }

  // Calculate trend
  const trend = calculateTrend(salesHistory)

  // Get EMA for smoothing
  const ema = exponentialMovingAverage(salesHistory, 7)
  const recentEMA = ema.slice(-7)
  const avgRecent = recentEMA.reduce((s, v) => s + v, 0) / recentEMA.length

  // Check for seasonality
  const seasonality = detectSeasonality(salesHistory, 7)

  // Generate daily forecast
  const dailyForecast = []
  for (let i = 0; i < forecastDays; i++) {
    let predicted = trend.intercept + trend.slope * (salesHistory.length + i)

    // Apply seasonal adjustment if detected
    if (seasonality.seasonal && seasonality.pattern.length > 0) {
      const dayIdx = i % seasonality.pattern.length
      const seasonalFactor = seasonality.pattern[dayIdx] / (avgRecent || 1)
      predicted *= seasonalFactor
    }

    dailyForecast.push(Math.max(0, Math.round(predicted * 100) / 100))
  }

  const totalForecast = Math.round(dailyForecast.reduce((s, v) => s + v, 0))

  // Confidence based on R² and data availability
  let confidence = Math.round(trend.r2 * 60 + Math.min(40, salesHistory.length * 2))
  confidence = Math.min(95, Math.max(10, confidence))

  return {
    productName,
    dailyForecast,
    totalForecast,
    averageDaily: Math.round((totalForecast / forecastDays) * 100) / 100,
    trend: trend.direction,
    trendStrength: trend.strength,
    seasonalPattern: seasonality.seasonal ? seasonality.pattern : null,
    confidence,
    algorithm: 'Time-Series (EMA + Linear Regression + Seasonal Decomposition)',
  }
}

// ============================================================
// 5. EXPORT
// ============================================================

export const analyticsEngine = {
  // Weighted Scoring
  calculateWeightedRiskScore,

  // Time-Series
  simpleMovingAverage,
  exponentialMovingAverage,
  calculateTrend,
  forecastLinear,
  detectSeasonality,
  calculateDemandRate,

  // Dynamic Pricing
  calculatePriceElasticity,
  generatePricingRecommendation,

  // Demand Forecasting
  forecastDemand,
}
