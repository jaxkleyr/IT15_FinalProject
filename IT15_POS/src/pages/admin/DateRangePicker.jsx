/* ============================================================
   FILE: DateRangePicker.jsx
   PURPOSE: Reusable date range picker with presets and dual
            calendar view for filtering admin reports.
   ============================================================ */

// Core React hooks + local state
import React, { useState, useMemo, useRef, useEffect } from 'react'

// Icon for the trigger button
import { Calendar } from 'lucide-react'

// Shared admin styling
import './admin-ui.css'

// Predefined date range shortcuts shown in the sidebar
const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'last30', label: 'Last 30 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'thisYear', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
]

// Formats a Date instance as DD/MM/YYYY for display
function formatDDMMYYYY(d) {
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

// Computes a `{ start, end }` date range given a preset id
function getPresetRange(presetId) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let start, end
  switch (presetId) {
    case 'today':
      start = end = today
      break
    case 'yesterday':
      start = end = new Date(today)
      start.setDate(start.getDate() - 1)
      break
    case 'last7':
      end = new Date(today)
      start = new Date(today)
      start.setDate(start.getDate() - 6)
      break
    case 'last30':
      end = new Date(today)
      start = new Date(today)
      start.setDate(start.getDate() - 29)
      break
    case 'thisMonth':
      start = new Date(today.getFullYear(), today.getMonth(), 1)
      end = new Date(today)
      break
    case 'lastMonth':
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      end = new Date(today.getFullYear(), today.getMonth(), 0)
      break
    case 'thisYear':
      start = new Date(today.getFullYear(), 0, 1)
      end = new Date(today)
      break
    default:
      start = new Date(today.getFullYear(), today.getMonth() - 6, 1)
      end = new Date(today)
  }
  return { start, end }
}

/* ------------------------------------------------------------
   COMPONENT: CalendarGrid
   PURPOSE: Renders a single month grid that supports selection,
            hover feedback, and prevents future dates.
   ------------------------------------------------------------ */
function CalendarGrid({ month, year, selectedStart, selectedEnd, hoverDate, onSelect, onHover }) {
  const today = new Date()
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startPad = firstDay.getDay()
  const daysInMonth = lastDay.getDate()
  const prevMonthDays = new Date(year, month, 0).getDate()
  const cells = []
  for (let i = 0; i < startPad; i++) {
    const d = prevMonthDays - startPad + i + 1
    const cellDate = new Date(year, month - 1, d)
    const isFuture = cellDate.getTime() > todayMidnight.getTime()
    cells.push(
      <button
        key={`prev-${i}`}
        type="button"
        className={`admin-drp-cell admin-drp-cell--other ${isFuture ? 'admin-drp-cell--disabled' : ''}`}
        disabled={isFuture}
        onClick={!isFuture ? () => onSelect(cellDate) : undefined}
      >
        {d}
      </button>
    )
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d)
    const isFuture = date.getTime() > todayMidnight.getTime()
    const isStart = selectedStart && date.getTime() === selectedStart.getTime()
    const isEnd = selectedEnd && date.getTime() === selectedEnd.getTime()
    const inRange =
      selectedStart &&
      selectedEnd &&
      date.getTime() >= selectedStart.getTime() &&
      date.getTime() <= selectedEnd.getTime()
    const isHover =
      hoverDate &&
      selectedStart &&
      !selectedEnd &&
      date.getTime() >= Math.min(selectedStart.getTime(), hoverDate.getTime()) &&
      date.getTime() <= Math.max(selectedStart.getTime(), hoverDate.getTime())
    cells.push(
      <button
        key={d}
        type="button"
        className={`admin-drp-cell ${isStart || isEnd ? 'admin-drp-cell--selected' : ''} ${inRange || isHover ? 'admin-drp-cell--range' : ''} ${isFuture ? 'admin-drp-cell--disabled' : ''}`}
        disabled={isFuture}
        onClick={!isFuture ? () => onSelect(date) : undefined}
        onMouseEnter={!isFuture ? () => onHover(date) : undefined}
      >
        {d}
      </button>
    )
  }
  const remaining = 42 - cells.length
  const nextMonth = new Date(year, month + 1, 1)
  for (let i = 0; i < remaining; i++) {
    const cellDate = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), i + 1)
    const isFuture = cellDate.getTime() > todayMidnight.getTime()
    cells.push(
      <button
        key={`next-${i}`}
        type="button"
        className={`admin-drp-cell admin-drp-cell--other ${isFuture ? 'admin-drp-cell--disabled' : ''}`}
        disabled={isFuture}
        onClick={!isFuture ? () => onSelect(cellDate) : undefined}
      >
        {i + 1}
      </button>
    )
  }
  return <div className="admin-drp-grid">{cells}</div>
}

// Short month labels for the dual calendar headers
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/* ------------------------------------------------------------
   COMPONENT: DateRangePicker
   PURPOSE: Controlled/partially-controlled date range selector
            with presets, hover feedback, and Apply/Cancel.
   ------------------------------------------------------------ */
export function DateRangePicker({ value = {}, onChange, onCancel, onApply, placeholder = 'Select date range' }) {
  // Dropdown open/close state
  const [open, setOpen] = useState(false)
  // Currently selected preset id (`custom` when user selects dates)
  const [preset, setPreset] = useState('custom')
  // Currently highlighted start/end dates
  const [start, setStart] = useState(value.start || null)
  const [end, setEnd] = useState(value.end || null)
  // Which boundary the user is currently picking (`start` or `end`)
  const [selecting, setSelecting] = useState(null)
  // Ref used to detect clicks outside the dropdown
  const pickerRef = useRef(null)

  // Close the picker when a click occurs outside of the dropdown
  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])
  // Left calendar month/year state
  const [leftMonth, setLeftMonth] = useState(() => {
    const d = value.start || new Date()
    return { month: d.getMonth(), year: d.getFullYear() }
  })
  // Right calendar month/year state (always one month ahead on init)
  const [rightMonth, setRightMonth] = useState(() => {
    const d = value.start || new Date()
    const next = new Date(d.getFullYear(), d.getMonth() + 1)
    return { month: next.getMonth(), year: next.getFullYear() }
  })
  // Currently hovered date to render temporary range feedback
  const [hoverDate, setHoverDate] = useState(null)

  // Keep internal start/end (and visible months) in sync when the
  // externally controlled `value` prop changes.
  useEffect(() => {
    const nextStart = value.start || null
    const nextEnd = value.end || null
    setStart(nextStart)
    setEnd(nextEnd)
    // When both are cleared, reset months to the current month view
    if (!nextStart && !nextEnd) {
      const today = new Date()
      setLeftMonth({ month: today.getMonth(), year: today.getFullYear() })
      const next = new Date(today.getFullYear(), today.getMonth() + 1)
      setRightMonth({ month: next.getMonth(), year: next.getFullYear() })
      setPreset('custom')
      setSelecting(null)
      setHoverDate(null)
    }
  }, [value.start, value.end])

  // String shown in the trigger and footer summarizing the range
  const displayText = useMemo(() => {
    if (start && end) return `${formatDDMMYYYY(start)} - ${formatDDMMYYYY(end)}`
    return placeholder
  }, [start, end, placeholder])

  // Handle a click on one of the quick preset buttons
  const handlePresetClick = (presetId) => {
    setPreset(presetId)
    if (presetId !== 'custom') {
      const { start: s, end: e } = getPresetRange(presetId)
      setStart(s)
      setEnd(e)
    }
  }

  // Handles a single date click inside the calendar; toggles between
  // selecting "start" and "end" and normalizes inverted selections.
  const handleDateSelect = (date) => {
    // When the user manually clicks a calendar date, any active preset
    // no longer applies — switch back to "Custom Range"
    if (preset !== 'custom') setPreset('custom')

    if (!selecting || selecting === 'start') {
      setStart(date)
      setEnd(null)
      setSelecting('end')
    } else {
      if (date.getTime() < start.getTime()) {
        setEnd(start)
        setStart(date)
      } else {
        setEnd(date)
      }
      setSelecting(null)
    }
  }

  // Apply the currently selected range back to the parent via onChange
  const handleApply = () => {
    if (start && end) {
      onChange({ start, end })
      setOpen(false)
      onApply?.({ start, end })
    }
  }

  // Cancel current changes and revert back to the last controlled value
  const handleCancel = () => {
    setOpen(false)
    setStart(value.start || null)
    setEnd(value.end || null)
    setSelecting(null)
    onCancel?.()
  }

  // ===== Date range picker trigger + dropdown =====
  return (
    <div className="admin-drp-wrap" ref={pickerRef}>
      <button
        type="button"
        className="admin-drp-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className="admin-drp-trigger-text">{displayText}</span>
        <Calendar size={18} className="admin-drp-trigger-icon" />
      </button>
      {open && (
        <div className="admin-drp-dropdown" role="dialog" aria-label="Choose date range">
          <div className="admin-drp-header">{displayText}</div>
          <div className="admin-drp-body">
            <div className="admin-drp-presets">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`admin-drp-preset ${preset === p.id ? 'active' : ''}`}
                  onClick={() => handlePresetClick(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="admin-drp-calendars">
              <div className="admin-drp-calendar">
                <div className="admin-drp-calendar-header">
                  <button type="button" className="admin-drp-nav" onClick={() => setLeftMonth((m) => ({ ...m, month: m.month - 1, year: m.month === 0 ? m.year - 1 : m.year }))}>&lt;</button>
                  <span>{MONTHS[leftMonth.month]} {leftMonth.year}</span>
                  <button type="button" className="admin-drp-nav" onClick={() => setLeftMonth((m) => ({ ...m, month: m.month + 1, year: m.month === 11 ? m.year + 1 : m.year }))}>&gt;</button>
                </div>
                <div className="admin-drp-weekdays">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <span key={d} className="admin-drp-weekday">{d}</span>
                  ))}
                </div>
                <CalendarGrid
                  month={leftMonth.month}
                  year={leftMonth.year}
                  selectedStart={start}
                  selectedEnd={end}
                  hoverDate={hoverDate}
                  onSelect={handleDateSelect}
                  onHover={setHoverDate}
                />
              </div>
              <div className="admin-drp-calendar">
                <div className="admin-drp-calendar-header">
                  <button type="button" className="admin-drp-nav" onClick={() => setRightMonth((m) => ({ ...m, month: m.month - 1, year: m.month === 0 ? m.year - 1 : m.year }))}>&lt;</button>
                  <span>{MONTHS[rightMonth.month]} {rightMonth.year}</span>
                  <button type="button" className="admin-drp-nav" onClick={() => setRightMonth((m) => ({ ...m, month: m.month + 1, year: m.month === 11 ? m.year + 1 : m.year }))}>&gt;</button>
                </div>
                <div className="admin-drp-weekdays">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <span key={d} className="admin-drp-weekday">{d}</span>
                  ))}
                </div>
                <CalendarGrid
                  month={rightMonth.month}
                  year={rightMonth.year}
                  selectedStart={start}
                  selectedEnd={end}
                  hoverDate={hoverDate}
                  onSelect={handleDateSelect}
                  onHover={setHoverDate}
                />
              </div>
            </div>
          </div>
          <div className="admin-drp-footer">
            <span className="admin-drp-footer-range">{displayText}</span>
            <div className="admin-drp-footer-actions">
              <button type="button" className="admin-btn admin-btn-secondary" onClick={handleCancel}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary admin-btn-apply" onClick={handleApply}>Apply</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
