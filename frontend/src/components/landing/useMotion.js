import { useEffect, useRef, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => !import.meta.env.SSR && window.matchMedia(QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const update = () => setReduced(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return reduced
}

// True while the element is on screen and the tab is in front, so the
// animated pieces do no work when nobody can see them.
export function useOnScreen(margin = '0px') {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)
  const [tabVisible, setTabVisible] = useState(() => import.meta.env.SSR || !document.hidden)

  useEffect(() => {
    if (!ref.current) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: margin }
    )
    observer.observe(ref.current)
    const onVisibility = () => setTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [margin])

  return [ref, inView && tabVisible]
}
