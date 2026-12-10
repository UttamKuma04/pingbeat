import React from 'react'

/**
 * Pixel-faithful replica of the badge that GET /api/monitors/<id>/badge/
 * actually returns (see backend/monitoring/views.py:monitor_badge) — same
 * 112×20 geometry, same two-panel split at x=55, same gradient overlay and
 * the same 1px text shadow trick shields.io uses.
 *
 * Rendered rather than fetched so the marketing page does not depend on a
 * live monitor existing, and so it cannot leak which monitors are published.
 * The thresholds below are the server's, not invented ones.
 */

function badgeColor(uptime) {
  if (uptime >= 99.0) return '#10b981'
  if (uptime >= 95.0) return '#f59e0b'
  return '#ef4444'
}

export function UptimeBadge({ uptime = 99.98, scale = 1, className }) {
  const label = `${uptime}%`
  const color = badgeColor(uptime)

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={112 * scale}
      height={20 * scale}
      viewBox="0 0 112 20"
      className={className}
      role="img"
      aria-label={`uptime ${label}`}
    >
      <linearGradient id="pb-badge-shine" x2="0" y2="100%">
        <stop offset="0" stopColor="#bbb" stopOpacity=".1" />
        <stop offset="1" stopOpacity=".1" />
      </linearGradient>
      <mask id="pb-badge-mask">
        <rect width="112" height="20" rx="3" fill="#fff" />
      </mask>
      <g mask="url(#pb-badge-mask)">
        <rect width="55" height="20" fill="#555" />
        <rect x="55" width="57" height="20" fill={color} />
        <rect width="112" height="20" fill="url(#pb-badge-shine)" />
      </g>
      <g
        fill="#fff"
        textAnchor="middle"
        fontFamily="DejaVu Sans,Verdana,Geneva,sans-serif"
        fontSize="11"
      >
        <text x="28.5" y="15" fill="#010101" fillOpacity=".3">
          uptime
        </text>
        <text x="28.5" y="14">
          uptime
        </text>
        <text x="83.5" y="15" fill="#010101" fillOpacity=".3">
          {label}
        </text>
        <text x="83.5" y="14">
          {label}
        </text>
      </g>
    </svg>
  )
}

export default UptimeBadge
