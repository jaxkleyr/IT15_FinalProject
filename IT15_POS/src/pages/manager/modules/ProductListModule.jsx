/* ============================================================
   FILE: ProductListModule.jsx
   PURPOSE: Product catalog management - add, edit, archive products.
            Supports view/details modal, search, status filter,
            date range filter, and archived products view.
   ============================================================ */

import React, { useState, useEffect } from 'react'
import { Plus, X, FileSearch, Edit3, Archive, RefreshCcw, Save, ArrowLeft, ImagePlus, Loader2 } from 'lucide-react'
import { ManagerBadge, TableToolbar, useTableToolbar } from './_shared'
import { Card, SectionHeader } from '../../admin/AdminComponents'
import { usePagination, PaginationBar } from '../../admin/Pagination'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { managerApi } from '../../../services/managerApi'
import { poseraApiService } from '../../../services/poseraApiService'
import { authService } from '../../../services/authService'
import { useManagerToast } from '../../../contexts/ManagerToastContext'
import { uploadImageToCloudinary } from '../../../services/cloudinaryService'
import { activityLogger } from '../../../services/activityLogger'
import '../../admin/admin-ui.css'

// Normalize API response to { id, name } for brands/categories (admin uses Posera/C# API; manager may use Node)
function toBrandOption(b) {
  return { brand_id: b.brandId ?? b.brand_id, brand_name: b.brandName ?? b.brand_name }
}
function toCategoryOption(c) {
  return { category_id: c.categoryId ?? c.category_id, category_name: c.categoryName ?? c.category_name }
}

export function ProductListModule() {
  const { showError, showSuccess } = useManagerToast()
  /* Product list state (from API; start empty so we don't show mock as real) */
  const [products, setProducts] = useState([])
  const [brands, setBrands] = useState([])
  const [categories, setCategories] = useState([])
  const [productsLoadError, setProductsLoadError] = useState(null)

  useEffect(() => {
    setProductsLoadError(null)
    managerApi.getProducts().then((list) => {
      setProducts(Array.isArray(list) ? list : [])
    }).catch((err) => {
      const msg = err && err.message ? err.message : 'Failed to load products.'
      setProductsLoadError(msg)
      showError(msg)
      setProducts([])
    })

    const companyId = authService.getCompanyId()
    const q = companyId != null ? `?companyId=${companyId}` : ''
    const fallbackBrands = () => managerApi.getBrands().then((list) => setBrands(Array.isArray(list) ? list.map(toBrandOption) : [])).catch(() => setBrands([]))
    const fallbackCategories = () => managerApi.getCategories().then((list) => setCategories(Array.isArray(list) ? list.map(toCategoryOption) : [])).catch(() => setCategories([]))

    // Fetch brands/categories from Posera (admin) when available; fallback to Node manager API
    poseraApiService.get(`/api/brands${q}`).then((res) => {
      if (res.ok && Array.isArray(res.data)) setBrands(res.data.map(toBrandOption))
      else fallbackBrands()
    }).catch(fallbackBrands)

    poseraApiService.get(`/api/categories${q}`).then((res) => {
      if (res.ok && Array.isArray(res.data)) setCategories(res.data.map(toCategoryOption))
      else fallbackCategories()
    }).catch(fallbackCategories)
  }, [showError])
  /* Modal visibility for add/edit form */
  const [modalOpen, setModalOpen] = useState(false)
  /* Product being edited (null when adding new) */
  const [editingProduct, setEditingProduct] = useState(null)
  /* Product selected for view-only details modal */
  const [viewProduct, setViewProduct] = useState(null)
  /* Product ID for archive/restore confirmation dialog */
  const [archiveConfirm, setArchiveConfirm] = useState(null)
  /* Toggle between active products and archived view */
  const [showArchived, setShowArchived] = useState(false)

  const tb = useTableToolbar(['All', 'Active', 'Inactive'])

  /* Form state for add/edit product */
  const [formData, setFormData] = useState({
    product_name: '',
    brand_name: '',
    category_name: '',
    cost_price: '',
    selling_price: '',
    expiry_date: '',
    status: 'Active',
    image_url: '',
  })

  const [imageUploading, setImageUploading] = useState(false)
  const [imageError, setImageError] = useState('')

  /* Filter products by search, status, archive state, expiry date range */
  const filtered = products.filter(p => {
    if (showArchived) { if (p.status !== 'Archived') return false }
    else { if (p.status === 'Archived') return false }
    if (tb.searchTerm && !(
      p.product_name.toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      p.category_name.toLowerCase().includes(tb.searchTerm.toLowerCase()) ||
      p.brand_name.toLowerCase().includes(tb.searchTerm.toLowerCase())
    )) return false
    if (!showArchived && tb.statusFilter !== 'All' && p.status !== tb.statusFilter) return false
    if (p.expiry_date && !tb.inRange(p.expiry_date)) return false
    return true
  })
  const pg = usePagination(filtered.length)

  /* Open add-product modal with empty form */
  const openAddModal = () => {
    setEditingProduct(null)
    setFormData({ product_name: '', brand_name: '', category_name: '', cost_price: '', selling_price: '', expiry_date: '', status: 'Active', image_url: '' })
    setImageError('')
    setModalOpen(true)
  }

  /* Open edit modal with product data pre-filled */
  const openEditModal = (product) => {
    setEditingProduct(product)
    setFormData({
      product_name: product.product_name,
      brand_name: product.brand_name,
      category_name: product.category_name,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      expiry_date: product.expiry_date,
      status: product.status,
      image_url: product.image_url || '',
    })
    setImageError('')
    setModalOpen(true)
  }

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageError('')
    setImageUploading(true)
    try {
      const { url } = await uploadImageToCloudinary(file)
      setFormData((prev) => ({ ...prev, image_url: url }))
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Failed to upload product photo.')
    } finally {
      setImageUploading(false)
    }
  }

  /* Save new or updated product (API then refresh) */
  const handleSave = () => {
    const payload = {
      product_name: formData.product_name,
      brand_name: formData.brand_name,
      category_name: formData.category_name,
      cost_price: formData.cost_price,
      selling_price: formData.selling_price,
      expiry_date: formData.expiry_date || null,
      status: formData.status,
      image_url: formData.image_url || null,
    }
    const done = (id) => {
      setModalOpen(false)
      showSuccess(editingProduct ? 'Product updated.' : 'Product created.')
      activityLogger.logCrud(editingProduct ? 'update' : 'create', 'Product', id ?? editingProduct?.product_id, payload?.product_name || '')
      setProductsLoadError(null)
      managerApi.getProducts().then((list) => setProducts(Array.isArray(list) ? list : [])).catch((err) => {
        showError(err && err.message ? err.message : 'Product saved but list could not refresh.')
      })
    }
    if (editingProduct) {
      managerApi.updateProduct(editingProduct.product_id, payload).then(() => done(editingProduct.product_id)).catch((err) => {
        showError(err && err.message ? err.message : 'Failed to update product.')
      })
    } else {
      managerApi.createProduct(payload).then((res) => {
        const id = res?.data?.productId ?? res?.productId ?? res?.data?.id
        done(id)
      }).catch((err) => {
        showError(err && err.message ? err.message : 'Failed to create product.')
      })
    }
  }

  /* Archive product (or restore if viewing archived) */
  const handleArchive = (id) => {
    const newStatus = showArchived ? 'Active' : 'Archived'
    managerApi.setProductStatus(id, newStatus).then(() => {
      setArchiveConfirm(null)
      activityLogger.logCrud(showArchived ? 'restore' : 'archive', 'Product', id, newStatus)
      showSuccess(showArchived ? 'Product restored.' : 'Product archived.')
      managerApi.getProducts().then(setProducts).catch(() => {})
    }).catch((err) => {
      setArchiveConfirm(null)
      showError(err && err.message ? err.message : 'Failed to update product status.')
    })
  }

  return (
    <div className="admin-module admin-animate-fade-in">
      <SectionHeader
        title={showArchived ? 'Archived Products' : 'Product List'}
        subtitle={showArchived ? 'View and restore archived products.' : 'Manage your product catalog — add, edit, and archive products.'}
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setShowArchived(!showArchived)} className={`admin-btn ${showArchived ? 'admin-btn-back' : 'admin-btn-archived-view'}`}>
              {showArchived ? <ArrowLeft size={16} /> : <Archive size={16} />}
              {showArchived ? 'Back' : 'View Archived'}
            </button>
            {!showArchived && (
              <button type="button" className="admin-btn admin-btn-primary" onClick={openAddModal}>
                <Plus size={16} /> Add Product
              </button>
            )}
          </div>
        }
      />

      <Card className="admin-table-card">
        <TableToolbar
          {...tb.toolbarProps}
          searchPlaceholder="Search products..."
          onExportPdf={async () => {
            const columns = ['Product Name', 'Brand', 'Category', 'Cost Price', 'Selling Price', 'Expiry Date', 'Status', 'Current Stock']
            const rows = filtered.map((p) => [
              String(p.product_name ?? '').slice(0, 50),
              String(p.brand_name ?? ''),
              String(p.category_name ?? ''),
              `₱${Number(p.cost_price ?? 0).toLocaleString()}`,
              `₱${Number(p.selling_price ?? 0).toLocaleString()}`,
              String(p.expiry_date ?? '—'),
              String(p.status ?? ''),
              String(p.current_stock ?? '—'),
            ])
            await exportTableToPdf({ title: 'Product List', subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} product(s)`, columns, rows, filename: 'manager-products.pdf' })
          }}
        />
        <div className="admin-table-wrap">
          {productsLoadError && (
            <div className="admin-banner admin-banner--warning" style={{ marginBottom: 12 }} role="alert">
              {productsLoadError} Check that the backend is running and you are logged in with a store account.
            </div>
          )}
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 56 }}>Photo</th>
                <th>Product Name</th>
                <th>Brand</th>
                <th>Category</th>
                <th>Cost Price</th>
                <th>Selling Price</th>
                <th>Expiry Date</th>
                <th>Status</th>
                <th>Current Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,0.5)' }}>
                    {products.length === 0 ? 'No products yet. Add your first product above.' : 'No products match the current filters.'}
                  </td>
                </tr>
              ) : pg.slice(filtered).map((p) => (
                <tr key={p.product_id}>
                  <td style={{ paddingLeft: 12, paddingRight: 4 }}>
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.product_name} style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', display: 'block' }} />
                    ) : (
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', color: 'rgba(255,255,255,0.3)' }}>N/A</div>
                    )}
                  </td>
                  <td className="admin-table-name">{p.product_name}</td>
                  <td className="admin-table-cell">{p.brand_name}</td>
                  <td className="admin-table-cell">{p.category_name}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace' }}>₱{Number(p.cost_price).toLocaleString()}</td>
                  <td className="admin-table-cell" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{Number(p.selling_price).toLocaleString()}</td>
                  <td className="admin-table-cell">{p.expiry_date}</td>
                  <td><ManagerBadge status={p.status} /></td>
                  <td className="admin-table-cell" style={{ fontWeight: 600 }}>{p.current_stock ?? '—'}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button type="button" className="admin-icon-btn admin-btn-view" title="View" onClick={() => setViewProduct(p)}><FileSearch size={18} /></button>
                      {showArchived ? (
                        <button type="button" className="admin-icon-btn admin-btn-archive" title="Retrieve" onClick={() => setArchiveConfirm(p.product_id)}><RefreshCcw size={18} /></button>
                      ) : (
                        <>
                          <button type="button" className="admin-icon-btn admin-btn-edit" title="Edit" onClick={() => openEditModal(p)}><Edit3 size={18} /></button>
                          <button type="button" className="admin-icon-btn admin-btn-archive" title="Archive" onClick={() => setArchiveConfirm(p.product_id)}><Archive size={18} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={pg.page} totalPages={pg.totalPages} setPage={pg.setPage} onPrev={pg.goPrev} onNext={pg.goNext} />
      </Card>

      {/* View product details modal (read-only) */}
      {viewProduct && (
        <div className="admin-modal-backdrop" onClick={() => setViewProduct(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Product Details</h3>
              <button type="button" className="admin-modal-close" onClick={() => setViewProduct(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              {viewProduct.image_url && (
                <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 12 }}>
                  <img src={viewProduct.image_url} alt={viewProduct.product_name} style={{ width: 96, height: 96, borderRadius: 12, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.1)' }} />
                </div>
              )}
              <div className="admin-modal-field"><label>Product Name</label><p className="admin-modal-value">{viewProduct.product_name}</p></div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Brand</label><p className="admin-modal-value">{viewProduct.brand_name}</p></div>
                <div className="admin-modal-field"><label>Category</label><p className="admin-modal-value">{viewProduct.category_name}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Cost Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace' }}>₱{Number(viewProduct.cost_price).toLocaleString()}</p></div>
                <div className="admin-modal-field"><label>Selling Price</label><p className="admin-modal-value" style={{ fontFamily: 'monospace', color: 'rgba(167,139,250,0.95)' }}>₱{Number(viewProduct.selling_price).toLocaleString()}</p></div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field"><label>Expiry Date</label><p className="admin-modal-value">{viewProduct.expiry_date}</p></div>
                <div className="admin-modal-field"><label>Status</label><p className="admin-modal-value"><ManagerBadge status={viewProduct.status} /></p></div>
              </div>
              <div className="admin-modal-field"><label>Current Stock</label><p className="admin-modal-value" style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewProduct.current_stock ?? '—'}</p></div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit product form modal */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{editingProduct ? 'Edit Product' : 'Add Product'}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setModalOpen(false)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-field">
                <label>Product Photo</label>
                <div className="admin-settings-profile-upload">
                  <div className="admin-profile-upload admin-profile-upload--circle">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      disabled={imageUploading}
                      className="admin-profile-upload-input"
                      id="manager-product-image"
                    />
                    <label
                      htmlFor="manager-product-image"
                      className="admin-profile-upload-label admin-profile-upload-label--circle"
                    >
                      {imageUploading ? (
                        <Loader2 size={24} className="admin-btn-loading-spinner" />
                      ) : formData.image_url ? (
                        <img
                          src={formData.image_url}
                          alt="Product"
                          className="admin-profile-upload-preview admin-profile-upload-preview--circle"
                        />
                      ) : (
                        <ImagePlus size={24} />
                      )}
                    </label>
                  </div>
                  <span className="admin-settings-profile-hint">Shown in POS product grid.</span>
                  {imageError && <p className="admin-field-error">{imageError}</p>}
                </div>
              </div>
              <div className="admin-modal-field">
                <label>Product Name</label>
                <input type="text" className="admin-input" value={formData.product_name} onChange={(e) => setFormData({ ...formData, product_name: e.target.value })} />
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Brand</label>
                  <select className="admin-modal-select" value={formData.brand_name} onChange={(e) => setFormData({ ...formData, brand_name: e.target.value })}>
                    <option value="">Select Brand</option>
                    {brands.map(b => (<option key={b.brand_id} value={b.brand_name}>{b.brand_name}</option>))}
                  </select>
                </div>
                <div className="admin-modal-field">
                  <label>Category</label>
                  <select className="admin-modal-select" value={formData.category_name} onChange={(e) => setFormData({ ...formData, category_name: e.target.value })}>
                    <option value="">Select Category</option>
                    {categories.map(c => (<option key={c.category_id} value={c.category_name}>{c.category_name}</option>))}
                  </select>
                </div>
              </div>
              <div className="admin-modal-field-row">
                <div className="admin-modal-field">
                  <label>Cost Price (₱)</label>
                  <input type="number" className="admin-input" value={formData.cost_price} onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })} />
                </div>
                <div className="admin-modal-field">
                  <label>Selling Price (₱)</label>
                  <input type="number" className="admin-input" value={formData.selling_price} onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })} />
                </div>
              </div>
              <div className="admin-modal-field">
                <label>Expiry Date</label>
                <input type="date" className="admin-input" value={formData.expiry_date} onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })} />
              </div>
              <div className="admin-modal-field">
                <label>Status</label>
                <select className="admin-modal-select" value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn--loading-wrap" onClick={handleSave}><Save size={16} /> {editingProduct ? 'Save Changes' : 'Create'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Archive/Restore confirmation dialog */}
      {archiveConfirm && (
        <div className="admin-modal-backdrop" onClick={() => setArchiveConfirm(null)}>
          <div className="admin-modal-dialog admin-modal-dialog--admin-page" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{showArchived ? 'Restore Product?' : 'Archive Product?'}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setArchiveConfirm(null)}><X size={22} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ color: 'rgba(255,255,255,0.7)' }}>{showArchived ? 'This product will be restored to active status.' : 'This product will be archived. You can restore it later from the archive.'}</p>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setArchiveConfirm(null)}>Cancel</button>
              <button type="button" className={`admin-btn ${showArchived ? 'admin-btn-primary' : 'admin-btn-danger'}`} onClick={() => handleArchive(archiveConfirm)}>
                {showArchived ? <><RefreshCcw size={16} /> Restore</> : <><Archive size={16} /> Archive</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
