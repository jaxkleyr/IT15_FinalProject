/* ============================================================
 * FILE: marketPriceService.js
 * PURPOSE: Simulated market price data and helper methods for
 *          competitor comparisons, benchmarks, and price-position
 *          analysis used by analytics and pricing UIs.
 * ============================================================ */

// --- Simulated Market Data for Beauty & Cosmetics ---
const MARKET_PRICE_DATABASE = {
  'Hydrating Facial Serum': {
    category: 'Skincare',
    subcategory: 'Serums',
    marketAvgPrice: 920,
    marketLowPrice: 699,
    marketHighPrice: 1299,
    competitors: [
      { name: 'BeautyPlus PH', price: 899, lastUpdated: '2026-02-07' },
      { name: 'GlowShop Manila', price: 950, lastUpdated: '2026-02-07' },
      { name: 'SkinStation', price: 1050, lastUpdated: '2026-02-06' },
      { name: 'Watsons PH', price: 879, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [890, 895, 900, 905, 910, 910, 915, 915, 920, 920, 920, 925, 925, 920, 918, 920, 922, 925, 925, 920, 918, 920, 920, 922, 925, 920, 918, 920, 920, 920],
    trend: 'stable',
    demandIndex: 82, // 0-100
  },
  'Vitamin C Day Cream': {
    category: 'Skincare',
    subcategory: 'Moisturizers',
    marketAvgPrice: 1150,
    marketLowPrice: 899,
    marketHighPrice: 1500,
    competitors: [
      { name: 'BeautyPlus PH', price: 1100, lastUpdated: '2026-02-07' },
      { name: 'GlowShop Manila', price: 1200, lastUpdated: '2026-02-06' },
      { name: 'SkinStation', price: 1250, lastUpdated: '2026-02-07' },
      { name: 'Mercury Drug', price: 1050, lastUpdated: '2026-02-05' },
    ],
    priceHistory30d: [1100, 1100, 1105, 1110, 1120, 1120, 1125, 1130, 1135, 1140, 1140, 1145, 1150, 1150, 1150, 1155, 1150, 1148, 1150, 1150, 1155, 1150, 1145, 1150, 1150, 1155, 1150, 1148, 1150, 1150],
    trend: 'slightly_increasing',
    demandIndex: 75,
  },
  'Matte Lipstick - Ruby': {
    category: 'Makeup',
    subcategory: 'Lips',
    marketAvgPrice: 475,
    marketLowPrice: 350,
    marketHighPrice: 650,
    competitors: [
      { name: 'BeautyPlus PH', price: 450, lastUpdated: '2026-02-07' },
      { name: 'Sephora PH', price: 550, lastUpdated: '2026-02-07' },
      { name: 'Watsons PH', price: 399, lastUpdated: '2026-02-06' },
      { name: 'SM Beauty', price: 480, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [480, 478, 475, 475, 470, 468, 470, 472, 475, 475, 478, 480, 478, 475, 475, 473, 475, 475, 478, 475, 472, 475, 475, 478, 475, 472, 475, 475, 475, 475],
    trend: 'stable',
    demandIndex: 68,
  },
  'Aloe Vera Gel 300ml': {
    category: 'Skincare',
    subcategory: 'Treatments',
    marketAvgPrice: 320,
    marketLowPrice: 199,
    marketHighPrice: 450,
    competitors: [
      { name: 'Nature Republic PH', price: 280, lastUpdated: '2026-02-07' },
      { name: 'Watsons PH', price: 299, lastUpdated: '2026-02-07' },
      { name: 'Mercury Drug', price: 350, lastUpdated: '2026-02-06' },
      { name: 'BeautyMNL', price: 330, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [310, 312, 315, 318, 320, 320, 318, 315, 318, 320, 322, 325, 322, 320, 318, 320, 320, 322, 320, 318, 320, 320, 322, 320, 318, 320, 320, 320, 320, 320],
    trend: 'stable',
    demandIndex: 55,
  },
  'Organic Toner': {
    category: 'Skincare',
    subcategory: 'Toners',
    marketAvgPrice: 550,
    marketLowPrice: 399,
    marketHighPrice: 750,
    competitors: [
      { name: 'The Ordinary PH', price: 520, lastUpdated: '2026-02-07' },
      { name: 'BeautyPlus PH', price: 580, lastUpdated: '2026-02-06' },
      { name: 'GlowShop Manila', price: 550, lastUpdated: '2026-02-07' },
      { name: 'Watsons PH', price: 499, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [540, 542, 545, 545, 548, 550, 550, 552, 555, 555, 550, 548, 550, 550, 552, 555, 555, 550, 548, 550, 550, 552, 550, 548, 550, 550, 552, 550, 548, 550],
    trend: 'stable',
    demandIndex: 61,
  },
  'Night Repair Cream': {
    category: 'Skincare',
    subcategory: 'Night Creams',
    marketAvgPrice: 1350,
    marketLowPrice: 999,
    marketHighPrice: 1800,
    competitors: [
      { name: 'Estée Lauder PH', price: 1700, lastUpdated: '2026-02-07' },
      { name: 'Olay PH', price: 1200, lastUpdated: '2026-02-07' },
      { name: 'BeautyPlus PH', price: 1350, lastUpdated: '2026-02-06' },
      { name: 'SkinStation', price: 1300, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [1300, 1310, 1320, 1325, 1330, 1340, 1345, 1350, 1350, 1355, 1350, 1348, 1350, 1355, 1360, 1355, 1350, 1348, 1350, 1350, 1355, 1350, 1345, 1350, 1350, 1355, 1350, 1348, 1350, 1350],
    trend: 'slightly_increasing',
    demandIndex: 72,
  },
  'Rose Perfume 50ml': {
    category: 'Fragrances',
    subcategory: 'Eau de Parfum',
    marketAvgPrice: 1600,
    marketLowPrice: 1200,
    marketHighPrice: 2200,
    competitors: [
      { name: 'Sephora PH', price: 1800, lastUpdated: '2026-02-07' },
      { name: 'SM Beauty', price: 1500, lastUpdated: '2026-02-07' },
      { name: 'Perfume Philippines', price: 1550, lastUpdated: '2026-02-06' },
      { name: 'FragranceX PH', price: 1650, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [1550, 1560, 1570, 1580, 1585, 1590, 1595, 1600, 1600, 1605, 1600, 1598, 1600, 1605, 1610, 1605, 1600, 1598, 1600, 1600, 1605, 1600, 1595, 1600, 1600, 1605, 1600, 1598, 1600, 1600],
    trend: 'slightly_increasing',
    demandIndex: 78,
  },
  'Moisturizing Lotion': {
    category: 'Skincare',
    subcategory: 'Body Care',
    marketAvgPrice: 420,
    marketLowPrice: 299,
    marketHighPrice: 599,
    competitors: [
      { name: 'Nivea PH', price: 380, lastUpdated: '2026-02-07' },
      { name: 'Watsons PH', price: 420, lastUpdated: '2026-02-07' },
      { name: 'Mercury Drug', price: 450, lastUpdated: '2026-02-06' },
      { name: 'BeautyMNL', price: 430, lastUpdated: '2026-02-07' },
    ],
    priceHistory30d: [410, 412, 415, 418, 420, 420, 418, 415, 418, 420, 422, 425, 422, 420, 418, 420, 420, 422, 420, 418, 420, 420, 422, 420, 418, 420, 420, 420, 420, 420],
    trend: 'stable',
    demandIndex: 65,
  },
}

// --- Category benchmarks ---
const CATEGORY_BENCHMARKS = {
  'Skincare': { avgMargin: 45, avgTurnover: 18, priceRange: '₱200 – ₱2,500', growthRate: 12 },
  'Makeup': { avgMargin: 55, avgTurnover: 22, priceRange: '₱150 – ₱3,000', growthRate: 8 },
  'Fragrances': { avgMargin: 60, avgTurnover: 10, priceRange: '₱500 – ₱5,000', growthRate: 15 },
  'Hair Care': { avgMargin: 40, avgTurnover: 20, priceRange: '₱150 – ₱1,500', growthRate: 6 },
  'Body Care': { avgMargin: 38, avgTurnover: 25, priceRange: '₱100 – ₱1,000', growthRate: 5 },
}

// ============================================================
// PUBLIC API
// ============================================================

export const marketPriceService = {
  /**
   * Get market price data for a product.
   * Returns null if product not found in database.
   */
  getMarketData(productName) {
    return MARKET_PRICE_DATABASE[productName] || null
  },

  /**
   * Get competitor prices for a product.
   */
  getCompetitorPrices(productName) {
    const data = MARKET_PRICE_DATABASE[productName]
    if (!data) return []
    return data.competitors.map((c) => ({
      ...c,
      priceDiff: null, // Will be calculated relative to store price
    }))
  },

  /**
   * Analyze price position relative to market.
   */
  analyzePricePosition(productName, storePrice) {
    const data = MARKET_PRICE_DATABASE[productName]
    if (!data) return null

    const diffFromAvg = storePrice - data.marketAvgPrice
    const diffPct = data.marketAvgPrice > 0 ? Math.round((diffFromAvg / data.marketAvgPrice) * 100) : 0

    let position
    if (diffPct > 10) position = 'above_market'
    else if (diffPct < -10) position = 'below_market'
    else position = 'at_market'

    const cheaperCompetitors = data.competitors.filter((c) => c.price < storePrice).length
    const totalCompetitors = data.competitors.length

    return {
      productName,
      storePrice,
      marketAvgPrice: data.marketAvgPrice,
      marketLowPrice: data.marketLowPrice,
      marketHighPrice: data.marketHighPrice,
      diffFromAvg,
      diffPct,
      position,
      positionLabel: position === 'above_market' ? 'Above Market'
        : position === 'below_market' ? 'Below Market'
        : 'At Market',
      cheaperCompetitors,
      totalCompetitors,
      competitorPrices: data.competitors.map((c) => ({
        ...c,
        priceDiff: storePrice - c.price,
        priceDiffPct: c.price > 0 ? Math.round(((storePrice - c.price) / c.price) * 100) : 0,
      })),
      demandIndex: data.demandIndex,
      trend: data.trend,
      priceHistory30d: data.priceHistory30d,
      category: data.category,
    }
  },

  /**
   * Get category benchmark data.
   */
  getCategoryBenchmark(category) {
    return CATEGORY_BENCHMARKS[category] || null
  },

  /**
   * Get all available market data (for admin/analytics dashboards).
   */
  getAllMarketData() {
    return Object.entries(MARKET_PRICE_DATABASE).map(([name, data]) => ({
      productName: name,
      ...data,
    }))
  },

  /**
   * Get market trend summary.
   */
  getMarketTrendSummary() {
    const products = Object.entries(MARKET_PRICE_DATABASE)
    const increasing = products.filter(([, d]) => d.trend.includes('increasing')).length
    const decreasing = products.filter(([, d]) => d.trend.includes('decreasing')).length
    const stable = products.filter(([, d]) => d.trend === 'stable').length

    return {
      totalTracked: products.length,
      increasing,
      decreasing,
      stable,
      avgDemandIndex: Math.round(products.reduce((s, [, d]) => s + d.demandIndex, 0) / products.length),
      lastUpdated: new Date().toISOString(),
      categories: Object.keys(CATEGORY_BENCHMARKS),
    }
  },

  /**
   * Search market data by product name (partial match).
   */
  searchProducts(query) {
    if (!query) return []
    const q = query.toLowerCase()
    return Object.entries(MARKET_PRICE_DATABASE)
      .filter(([name]) => name.toLowerCase().includes(q))
      .map(([name, data]) => ({ productName: name, ...data }))
  },
}
