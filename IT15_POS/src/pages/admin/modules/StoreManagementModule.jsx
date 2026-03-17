/* ============================================================
   FILE: StoreManagementModule.jsx
   PURPOSE: Two-panel layout: store list (Companies from API) and
            store detail view. Subscription History from API only.
   ============================================================ */

import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronDown,
  Filter,
  Loader2,
  Search,
  Store,
  X,
} from 'lucide-react'
import { Card, Badge, SectionHeader } from '../AdminComponents'
import { usePagination, PaginationBar } from '../Pagination'
import { ExportPdfButton } from '../../../components/ExportPdfButton'
import { exportTableToPdf } from '../../../utils/exportPdf'
import { poseraApiService } from '../../../services/poseraApiService'
import { activityLogger } from '../../../services/activityLogger'
import '../admin-ui.css'

// Pagination size for store list
const STORE_PAGE_SIZE = 10

function formatDate(d) {
  if (!d) return '—'
  const date = typeof d === 'string' ? new Date(d) : d
  return isNaN(date.getTime()) ? String(d) : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

/* ----------------------------------------------------------
   COMPONENT: StoreManagementModule
   PURPOSE: Two-panel layout: store list (Companies from API) and
            store detail view. Subscription History modal from API.
   ---------------------------------------------------------- */
export function StoreManagementModule() {
  const [stores, setStores] = useState([])
  const [storesLoading, setStoresLoading] = useState(true)
  const [selectedStore, setSelectedStore] = useState(null)
  const [filter, setFilter] = useState('All')
  const [showSubscriptionHistoryModal, setShowSubscriptionHistoryModal] = useState(false)
  const [subscriptionHistory, setSubscriptionHistory] = useState([])
  const [subscriptionHistoryLoading, setSubscriptionHistoryLoading] = useState(false)
  const [storeFilterOpen, setStoreFilterOpen] = useState(false)
  const storeFilterRef = useRef(null)
  const [storeSearchQuery, setStoreSearchQuery] = useState('')

  // Initial fetch: companies (stores) from API
  useEffect(() => {
    let cancelled = false
    setStoresLoading(true)
    poseraApiService.get('/api/companies').then((res) => {
      if (cancelled) return
      setStoresLoading(false)
      if (res.ok && Array.isArray(res.data)) {
        const mapped = res.data.map((c) => ({
          id: c.companyId,
          companyId: c.companyId,
          name: c.companyName,
          storeCode: `STR-${String(c.companyId).padStart(4, '0')}`,
          owner: c.ownerName ?? '—',
          ownerEmail: c.ownerEmail ?? c.contactEmail ?? '—',
          location: c.address ?? '—',
          plan: c.currentPlanName ?? '—',
          status: c.status ?? 'Active',
          subscriptionStatus: c.subscriptionStatus ?? '—',
          joined: formatDate(c.createdAt),
          dateRegistered: formatDate(c.createdAt),
          contact: c.contactNumber ?? '—',
          email: c.contactEmail ?? '—',
          revenue: typeof c.last30DaysRevenue === 'number'
            ? `₱${Number(c.last30DaysRevenue).toLocaleString()}`
            : '—',
          users: typeof c.activeUsersCount === 'number' ? String(c.activeUsersCount) : '—',
          lastActivityDate: c.lastActivityAt ? formatDate(c.lastActivityAt) : '—',
          storeLogoUrl: c.logoUrl ?? null,
        }))
        setStores(mapped)
        if (mapped.length > 0 && !selectedStore) setSelectedStore(mapped[0])
      } else {
        setStores([])
      }
    }).catch(() => {
      if (!cancelled) { setStoresLoading(false); setStores([]) }
    })
    return () => { cancelled = true }
  }, [])

  // When opening Subscription History modal, fetch history for selected store
  const openSubscriptionHistory = () => {
    if (!selectedStore) return
    activityLogger.log({ action: 'VIEW_SUBSCRIPTION_HISTORY', entity: 'Store', details: `Opened subscription history for ${selectedStore.name}`, category: 'Admin', level: 'audit', metadata: { entityId: selectedStore.companyId ?? selectedStore.id } })
    setShowSubscriptionHistoryModal(true)
    setSubscriptionHistory([])
    setSubscriptionHistoryLoading(true)
    poseraApiService.get(`/api/companies/${selectedStore.companyId ?? selectedStore.id}/subscriptions`).then((res) => {
      setSubscriptionHistoryLoading(false)
      if (res.ok && Array.isArray(res.data)) setSubscriptionHistory(res.data)
      else setSubscriptionHistory([])
    }).catch(() => {
      setSubscriptionHistoryLoading(false)
      setSubscriptionHistory([])
    })
  }

  // Close filter dropdown on outside click
  useEffect(() => {
    if (!storeFilterOpen) return
    const handleClick = (e) => {
      if (storeFilterRef.current && !storeFilterRef.current.contains(e.target)) setStoreFilterOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [storeFilterOpen])

  // Filter stores by status, then by search query
  const statusFilteredStores = filter === 'All' ? stores : stores.filter((s) => s.status === filter)
  const filteredStores = storeSearchQuery.trim()
    ? statusFilteredStores.filter(
        (s) =>
          (s.name && s.name.toLowerCase().includes(storeSearchQuery.toLowerCase())) ||
          (s.owner && s.owner.toLowerCase().includes(storeSearchQuery.toLowerCase())) ||
          (s.location && s.location.toLowerCase().includes(storeSearchQuery.toLowerCase()))
      )
    : statusFilteredStores
  const totalStores = filteredStores.length
  const { page, setPage, totalPages, slice, goPrev, goNext } = usePagination(totalStores, 1)
  const pageStores = totalStores <= STORE_PAGE_SIZE ? filteredStores : slice(filteredStores)

  // Reset to page 1 when filter or search changes
  useEffect(() => {
    setPage(1)
  }, [filter, storeSearchQuery, setPage])

  // If selected store no longer in filtered list, select first filtered store
  useEffect(() => {
    if (filteredStores.length > 0 && selectedStore && !filteredStores.find((s) => s.id === selectedStore.id)) {
      setSelectedStore(filteredStores[0])
    }
  }, [filter, filteredStores])

  const showStoreOverlay = showSubscriptionHistoryModal

  return (
    <div className={`admin-module admin-module--full admin-animate-fade-in ${showStoreOverlay ? 'admin-module-with-overlay' : ''}`}>
      <div className={showStoreOverlay ? 'admin-module-content admin-module-content--blurred' : 'admin-module-content'}>
      <SectionHeader
        title="Store Management"
        subtitle="Oversee all tenant companies."
        actions={
          <ExportPdfButton
            onClick={async () => {
              activityLogger.log({ action: 'EXPORT_PDF', entity: 'Store', details: `Exported store list (${filteredStores.length} stores)`, category: 'Admin', level: 'audit' })
              const columns = ['Store', 'Owner', 'Location', 'Status', 'Plan', 'Date Registered', 'Last Activity']
              const rows = filteredStores.map((s) => [
                String(s.name ?? '').slice(0, 50),
                String(s.owner ?? '').slice(0, 40),
                String(s.location ?? '').slice(0, 40),
                String(s.status ?? ''),
                String(s.plan ?? '—'),
                String(s.dateRegistered ?? s.joined ?? '—'),
                String(s.lastActivityDate ?? '—'),
              ])
              await exportTableToPdf({
                title: 'Store Management',
                subtitle: `Exported ${new Date().toLocaleString()} • ${rows.length} store(s)`,
                columns,
                rows,
                filename: 'admin-stores.pdf',
              })
            }}
          />
        }
      />
      {/* Two-panel layout: store list (left) + store detail (right) */}
      <div className="admin-store-layout">
        {/* Store list with search, filter, pagination */}
        <Card className="admin-store-list-card">
          <div className="admin-store-list-header">
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" />
              <input
                type="text"
                placeholder="Search stores..."
                className="admin-input admin-search-input"
                value={storeSearchQuery}
                onChange={(e) => setStoreSearchQuery(e.target.value)}
                aria-label="Search stores"
              />
              {storeSearchQuery.trim() !== '' && (
                <button
                  type="button"
                  className="admin-search-clear"
                  onClick={() => setStoreSearchQuery('')}
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <div className="admin-store-filter-dropdown-wrap" ref={storeFilterRef}>
              <button
                type="button"
                className="admin-btn admin-btn-apply-filter admin-store-filter-btn"
                onClick={() => setStoreFilterOpen((o) => !o)}
                title="Filter"
                aria-label="Filter"
                aria-expanded={storeFilterOpen}
              >
                <Filter size={18} />
                <ChevronDown size={14} className="admin-store-filter-chevron" />
              </button>
              {storeFilterOpen && (
                <div className="admin-store-filter-dropdown">
                  {['All', 'Pending', 'Active', 'Inactive'].map((status) => (
                <button
                  key={status}
                  type="button"
                      className={filter === status ? 'active' : ''}
                      onClick={() => { setFilter(status); setStoreFilterOpen(false); }}
                >
                  {status}
                </button>
              ))}
                </div>
              )}
            </div>
          </div>
          <div className="admin-store-list">
            {storesLoading ? (
              <div className="admin-store-list-empty">
                <Loader2 size={24} className="admin-loading-spinner" style={{ margin: '0 auto' }} />
                <span>Loading stores…</span>
              </div>
            ) : (
            pageStores.map((store) => (
              <div
                key={store.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  activityLogger.log({ action: 'VIEW_STORE', entity: 'Store', details: `Selected store: ${store.name}`, category: 'Admin', level: 'audit', metadata: { entityId: store.companyId ?? store.id } })
                  setSelectedStore(store)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    activityLogger.log({ action: 'VIEW_STORE', entity: 'Store', details: `Selected store: ${store.name}`, category: 'Admin', level: 'audit', metadata: { entityId: store.companyId ?? store.id } })
                    setSelectedStore(store)
                  }
                }}
                className={`admin-store-list-item ${selectedStore?.id === store.id ? 'active' : ''}`}
              >
                <div className="admin-store-list-item-header">
                  <h4>{store.name}</h4>
                  <Badge status={store.status} />
                </div>
                <p className="admin-store-list-item-owner">{store.owner} · {store.plan}</p>
                <p className="admin-store-list-item-meta">{store.location} · {store.revenue}/mo</p>
              </div>
            ))
            )}
            {!storesLoading && filteredStores.length === 0 && (
              <div className="admin-store-list-empty">No stores found.</div>
            )}
          </div>
          {totalStores > STORE_PAGE_SIZE && (
            <div className="admin-store-list-pagination">
              <PaginationBar page={page} totalPages={totalPages} setPage={setPage} onPrev={goPrev} onNext={goNext} />
            </div>
          )}
        </Card>
        <Card className="admin-store-detail-card">
          {selectedStore ? (
            <div className="admin-store-detail admin-animate-fade-in">
              <div className="admin-store-detail-hero">
                <div className="admin-store-detail-hero-inner">
                  <div className="admin-store-detail-logo">
                    {selectedStore.storeLogoUrl ? (
                      <img src={selectedStore.storeLogoUrl} alt="" />
                    ) : (
                      <span>{selectedStore.name.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <h2 className="admin-store-detail-title admin-store-detail-title--white">{selectedStore.name}</h2>
                    <p className="admin-store-detail-code admin-store-detail-location--white">{selectedStore.storeCode ?? `#${String(selectedStore.id).padStart(4, '0')}`}</p>
                  </div>
                </div>
              </div>
              <div className="admin-store-detail-body">
                <label className="admin-store-detail-owner-label">Admin</label>
                <div className="admin-store-detail-owner-row">
                  <div className="admin-store-detail-owner-avatar">
                    {selectedStore.ownerImageUrl ? (
                      <img src={selectedStore.ownerImageUrl} alt="" />
                    ) : (
                      <span>{(selectedStore.owner || 'O').charAt(0)}</span>
                    )}
                  </div>
                  <div className="admin-store-detail-owner-name">{selectedStore.owner}</div>
                </div>
                <div className="admin-store-detail-cards">
                  <div className="admin-store-detail-card-item">
                    <h3 className="admin-store-detail-card-label">Financials</h3>
                    <div className="admin-store-detail-card-value">{selectedStore.revenue}</div>
                    <p className="admin-store-detail-card-meta">From reports</p>
                  </div>
                  <div className="admin-store-detail-card-item">
                    <h3 className="admin-store-detail-card-label">Active Users</h3>
                    <div className="admin-store-detail-card-value">{selectedStore.users}</div>
                    <p className="admin-store-detail-card-meta">Active Accounts</p>
                  </div>
                </div>
                <h3 className="admin-store-detail-section-title">Store Profile</h3>
                <div className="admin-store-detail-grid admin-store-detail-grid--wide">
                  <div>
                    <label className="admin-field-label">Store / Company Name</label>
                    <p className="admin-field-value">{selectedStore.name}</p>
                  </div>
                  <div>
                    <label className="admin-field-label">Store Code / ID</label>
                    <p className="admin-field-value admin-store-id">{selectedStore.storeCode ?? `#${String(selectedStore.id).padStart(4, '0')}`}</p>
                  </div>
                  <div>
                    <label className="admin-field-label">Subscription Status</label>
                    <p className="admin-field-value"><Badge status={selectedStore.subscriptionStatus ?? selectedStore.status} /></p>
                  </div>
                  <div>
                    <label className="admin-field-label">Current Plan Name</label>
                    <p className="admin-field-value">{selectedStore.plan}</p>
                  </div>
                  <div>
                    <label className="admin-field-label">Store Status</label>
                    <p className="admin-field-value"><Badge status={selectedStore.status} /></p>
                  </div>
                  <div>
                    <label className="admin-field-label">Date Registered</label>
                    <p className="admin-field-value">{selectedStore.dateRegistered ?? selectedStore.joined}</p>
                  </div>
                  <div>
                    <label className="admin-field-label">Last Activity Date</label>
                    <p className="admin-field-value">{selectedStore.lastActivityDate ?? '—'}</p>
                  </div>
                  <div>
                    <label className="admin-field-label">Contact Email</label>
                    <p className="admin-field-value">{selectedStore.email}</p>
                  </div>
                </div>
              </div>
              <div className="admin-store-detail-actions">
                <button type="button" className="admin-btn admin-btn-primary" onClick={openSubscriptionHistory}>Subscription History</button>
              </div>
            </div>
          ) : (
            <div className="admin-store-detail-empty">
              <Store size={48} className="admin-store-detail-empty-icon" />
              <p>Select a store to view details</p>
            </div>
          )}
        </Card>
      </div>
      </div>

      {/* Subscription History modal */}
      {showStoreOverlay && selectedStore && (
        <div
          className="admin-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setShowSubscriptionHistoryModal(false)}
        >
          <div className="admin-modal-dialog admin-modal-dialog--admin-page admin-store-audit-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Subscription History — {selectedStore.name}</h3>
              <button type="button" className="admin-modal-close" onClick={() => setShowSubscriptionHistoryModal(false)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div className="admin-store-audit-body">
              {subscriptionHistoryLoading ? (
                <div className="admin-store-list-empty">
                  <Loader2 size={24} className="admin-loading-spinner" style={{ margin: '0 auto' }} />
                  <span>Loading history…</span>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Plan</th>
                        <th>Price</th>
                        <th>Duration</th>
                        <th>Start</th>
                        <th>End</th>
                        <th>Payment</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscriptionHistory.length === 0 ? (
                        <tr><td colSpan={7} className="admin-table-empty">No subscription history.</td></tr>
                      ) : (
                        subscriptionHistory.map((row) => (
                          <tr key={row.subscriptionId}>
                            <td>{row.planName}</td>
                            <td>{row.planPrice != null ? `₱${Number(row.planPrice).toLocaleString()}` : '—'}</td>
                            <td>{row.durationDays != null ? `${row.durationDays} days` : '—'}</td>
                            <td>{formatDate(row.startDate)}</td>
                            <td>{formatDate(row.endDate)}</td>
                            <td>{row.paymentMethod ?? '—'}</td>
                            <td><Badge status={row.status} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setShowSubscriptionHistoryModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
