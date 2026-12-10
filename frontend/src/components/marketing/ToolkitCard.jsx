import React from 'react'
import { Button, cx, Tag } from '../ui/primitives'

/**
 * The reference's signature component: a wide card split down the middle.
 * Product UI fills the left; a cream panel on the right carries the title, a
 * row of bordered mono outcome tags, a bold lead-in sentence and a full-width
 * pill CTA.
 *
 * Measured from newrelic.com — see docs/ui-rebuild/REFERENCE.md §4.3. The
 * left half there is a screenshot on a painted gradient; here it is the live
 * coded mock, which is both honest and sharper at any zoom.
 */
export function ToolkitCard({ title, tags = [], lead, body, cta, mock, className }) {
  return (
    <div
      className={cx(
        'grid overflow-hidden rounded-lg border border-line bg-surface-2 shadow-card lg:grid-cols-5',
        className
      )}
    >
      {/* Left: real product UI, on the faint grid rather than painted art. */}
      <div className="grid-texture relative flex min-w-0 items-center overflow-hidden border-b border-line bg-surface-1 p-5 lg:col-span-3 lg:border-b-0 lg:border-r lg:p-7">
        <div className="relative w-full min-w-0 overflow-x-auto">{mock}</div>
      </div>

      {/* Right: the cream panel. */}
      <div className="flex min-w-0 flex-col bg-cream p-6 text-on-cream lg:col-span-2 lg:p-8">
        <h3 className="text-display-md">{title}</h3>

        {tags.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag}>
                {/* Bordered mono uppercase, as measured — not a filled chip. */}
                <Tag className="border-on-cream/25 text-on-cream-2">{tag}</Tag>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-6 text-sm leading-relaxed text-on-cream-2">
          <strong className="font-semibold text-on-cream">{lead}</strong> {body}
        </p>

        {/* Pushed to the bottom so the CTA lines up across cards of different
            copy lengths, the way it does on the reference. */}
        <div className="mt-auto pt-7">
          <Button variant="onCreamSoft" size="lg" to={cta.to} className="w-full">
            {cta.label}
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * Hard-edged colour blocks marking the seam between two sections. The
 * reference uses this instead of a rule or a gradient, and the irregular
 * widths are what stop it reading as a progress bar.
 *
 * Purely decorative, so it is hidden from assistive tech.
 */
export function SectionDivider({ accent = 'brand', className }) {
  const tone = {
    brand: 'var(--brand-500-rgb)',
    info: 'var(--info-rgb)',
    ssl: 'var(--ssl-rgb)',
    up: 'var(--up-rgb)',
  }[accent]

  // Fixed, not random: the strip must not change between builds.
  const blocks = [
    [8, 0.18], [12, 0.55], [6, 0.1], [14, 1], [5, 0.3],
    [11, 0.75], [7, 0.14], [9, 0.45], [13, 0.9], [15, 0.22],
  ]

  return (
    <div className="flex h-2 w-full" aria-hidden="true">
      {blocks.map(([flex, alpha], i) => (
        <span
          key={i}
          style={{ flex, backgroundColor: `rgb(${tone} / ${alpha})` }}
          className={className}
        />
      ))}
    </div>
  )
}

export default ToolkitCard
