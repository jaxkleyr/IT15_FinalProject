/* ============================================================
   FILE: PrintStoreHeader.jsx
   PURPOSE: Store information header visible only when printing/PDF.
            Fetches store logo and shows it in a circle beside store info.
   ============================================================ */

import { useState, useEffect } from 'react'
import { tenantService } from '../services/tenantService'

/**
 * Renders a header block that is hidden on screen and visible in print.
 * Store logo is fetched from tenant and displayed in a circle beside store information.
 * Used by all role layouts (Admin, Owner, Manager, Cashier, Accounting).
 */
export function PrintStoreHeader() {
  const tenant = tenantService.getCurrentTenant()
  const config = tenantService.getReceiptConfig()
  const [generatedOn, setGeneratedOn] = useState(() =>
    new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  )
  const [logoError, setLogoError] = useState(false)

  const storeName = config?.storeName || tenant?.name || 'POSÉRA Store'
  const location = config?.location || tenant?.location || ''
  const storeCode = config?.storeCode || tenant?.storeCode || ''
  const contact = tenant?.owner ? `Contact: ${tenant.owner}` : ''
  const logoUrl = tenant?.settings?.logoUrl || tenant?.logoUrl || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('it15pos_store_logo_url') : null)

  // Update generated date when user actually prints (beforeprint fires)
  useEffect(() => {
    const handleBeforePrint = () => {
      setGeneratedOn(
        new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
      )
    }
    window.addEventListener('beforeprint', handleBeforePrint)
    return () => window.removeEventListener('beforeprint', handleBeforePrint)
  }, [])

  return (
    <div className="print-store-header" aria-hidden="true">
      <div className="print-store-header__inner">
        {/* Store logo (circle) beside store information */}
        <div className="print-store-header__store-block">
          <div className="print-store-header__logo-wrap">
            {logoUrl && !logoError ? (
              <img
                src={logoUrl}
                alt=""
                className="print-store-header__logo print-store-header__logo--circle"
                onError={() => setLogoError(true)}
              />
            ) : (
              <div className="print-store-header__logo-placeholder">POSÉRA</div>
            )}
          </div>
          <div className="print-store-header__info">
            <h1 className="print-store-header__name">{storeName}</h1>
            {location && <p className="print-store-header__location">{location}</p>}
            {storeCode && <p className="print-store-header__code">Store Code: {storeCode}</p>}
            {contact && <p className="print-store-header__contact">{contact}</p>}
            <p className="print-store-header__generated">Generated on: {generatedOn}</p>
          </div>
        </div>
        <div className="print-store-header__system-logo-wrap">
          <img
            src="/posera-logo.png"
            alt="POSÉRA system logo"
            className="print-store-header__system-logo"
          />
        </div>
      </div>
    </div>
  )
}
