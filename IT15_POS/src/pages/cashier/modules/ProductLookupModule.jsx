/* ============================================================
   FILE: ProductLookupModule.jsx
   PURPOSE: Product lookup / price check for cashiers. Search
            products by name or scan; view price and stock
            without opening POS. Data from backend.
   ============================================================ */
import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, Loader2, ArrowRight } from 'lucide-react'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { managerApi } from '../../../services/managerApi'
import { authService } from '../../../services/authService'
import '../../admin/admin-ui.css'
import { usePagination, PaginationBar } from '../../admin/Pagination'

function mapProduct(p) {
  return {
    product_id: p.product_id ?? p.productId,
    product_name: p.product_name ?? p.productName ?? '',
    selling_price: Number(p.selling_price ?? p.sellingPrice) ?? 0,
    category: p.category_name ?? p.category ?? '',
    brand: p.brand_name ?? p.brand ?? '',
    stock: Number(p.current_stock ?? p.currentStock) ?? 0,
    status: p.status ?? 'Active',
  }
}

export function ProductLookupModule() {
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [error, setError] = useState(null)

  const fetchProducts = useCallback(() => {
    if (authService.getCompanyId() == null) {
      setLoading(false)
      setError('Please log in with a store account.')
      return
    }
    setLoading(true)
    setError(null)
    managerApi.getProducts()
      .then((list) => {
        const mapped = Array.isArray(list) ? list.map(mapProduct).filter((p) => (p.status || '').toLowerCase() !== 'archived') : []
        setProducts(mapped)
      })
      .catch((err) => {
        setProducts([])
        setError(err?.message || 'Unable to load products.')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  const term = searchTerm.trim().toLowerCase()
  const filtered = term
    ? products.filter(
        (p) =>
          (p.product_name || '').toLowerCase().includes(term) ||
          (p.brand || '').toLowerCase().includes(term) ||
          (p.category || '').toLowerCase().includes(term)
      )
    : products.slice(0, 50)
  const pg = usePagination(filtered.length)

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title="Product Lookup"
        subtitle="Search products to check price and stock. Use this for quick price checks without opening the POS."
      />

      <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="admin-search-wrap" style={{ flex: 1, minWidth: 220, maxWidth: 400 }}>
          <Search size={16} className="admin-search-icon" />
          <input
            type="text"
            className="admin-input admin-search-input"
            placeholder="Search by product name, brand, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search products"
          />
          {searchTerm && (
            <button type="button" className="admin-search-clear" onClick={() => setSearchTerm('')} title="Clear" aria-label="Clear search">
              <X size={16} />
            </button>
          )}
        </div>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => navigate('/cashier/transactions/pos')}>
          <ArrowRight size={18} /> Open POS
        </button>
      </div>

      {error && (
        <div style={{ padding: 16, marginBottom: 24, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, color: 'rgba(239,68,68,0.95)' }}>
          {error}
        </div>
      )}

      <Card className="admin-table-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>Stock</th>
              </tr>
            </thead>
            <tbody>
              {loading && products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 48 }}>
                    <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }} />
                    <span style={{ marginLeft: 12 }}>Loading products…</span>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="admin-table-cell" style={{ textAlign: 'center', padding: 48, color: 'rgba(255,255,255,0.5)' }}>
                    {products.length === 0 ? 'No products in catalog.' : 'No products match your search.'}
                  </td>
                </tr>
              ) : (
                pg.slice(filtered).map((p) => (
                  <tr key={p.product_id}>
                    <td className="admin-table-cell" style={{ fontWeight: 600 }}>{p.product_name}</td>
                    <td className="admin-table-cell"><span className="admin-badge admin-badge--basic">{p.brand || '—'}</span></td>
                    <td className="admin-table-cell" style={{ color: 'rgba(255,255,255,0.7)' }}>{p.category || '—'}</td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', fontWeight: 700, color: 'rgba(167,139,250,0.95)' }}>
                      ₱{p.selling_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="admin-table-cell" style={{ textAlign: 'right', color: p.stock <= 0 ? 'rgba(239,68,68,0.95)' : 'rgba(34,197,94,0.95)', fontWeight: 600 }}>
                      {p.stock} {p.stock === 1 ? 'unit' : 'units'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>
    </div>
  )
}
