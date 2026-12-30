import React, { useEffect, useRef } from 'react'

export function Loading({ children = 'Fetching the latest' }) {
  return (
    <div className="ap-loading" role="status">
      <span aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.15}s` }} />)}
      </span>
      {children}
    </div>
  )
}

export function Note({ bad = false, children }) {
  if (!children) return null
  return <p className={`ap-note ${bad ? 'is-bad' : ''}`} role={bad ? 'alert' : 'status'}>{children}</p>
}

export function Empty({ title, children }) {
  return (
    <div className="ap-empty">
      <strong>{title}</strong>
      {children}
    </div>
  )
}

// items: [label, value, unit?]
export function Figures({ items }) {
  return (
    <dl className="ap-figures">
      {items.map(([label, value, unit]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? '–'}{unit && value != null && <small>{unit}</small>}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Facts({ rows }) {
  return (
    <dl className="ap-fact">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  )
}

export function Panel({ title, side = false, className = '', onClose, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`ap-over ${side ? 'is-side' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current) onClose()
      }}
    >
      <div className={`ap-panel ${className}`}>{children}</div>
    </dialog>
  )
}

export function Confirm({ title, children, action, busy, onConfirm, onClose }) {
  return (
    <Panel title={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="ap-soft" style={{ margin: '0.75rem 0 1.5rem' }}>{children}</p>
      <div className="ap-actions">
        <button type="button" className="ap-btn" disabled={busy} onClick={onConfirm}>{busy ? 'One moment' : action}</button>
        <button type="button" className="ap-link" onClick={onClose}>Keep it</button>
      </div>
    </Panel>
  )
}
