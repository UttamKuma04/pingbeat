import React from 'react'

/**
 * Formerly a scroll-triggered fade-up (translate-y-6 + opacity, 700ms, with a
 * staggered delay) applied to nearly every block on four pages. That uniform
 * per-element reveal is one of the clearest tells of a generated page: the
 * motion carries no information, and half a section is invisible until it
 * happens to scroll past.
 *
 * It is now a plain wrapper. The `delay` prop is accepted and ignored so the
 * ~60 existing call sites keep working; the section-level `.settle` animation
 * in index.css covers the cases where motion actually says something.
 */
function Reveal({ children, delay, className = '', ...rest }) {
  void delay
  return (
    <div className={className} {...rest}>
      {children}
    </div>
  )
}

export default Reveal
