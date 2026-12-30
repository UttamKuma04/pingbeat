// Google Analytics sets cookies, so nothing here runs until the visitor has
// said yes. See utils/consent.js and components/site/CookieNotice.jsx.
export const MEASUREMENT_ID = import.meta.env.VITE_MEASUREMENT_ID || ''

export function startAnalytics() {
  if (!MEASUREMENT_ID) return
  window[`ga-disable-${MEASUREMENT_ID}`] = false
  if (window.gtag) return

  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() { window.dataLayer.push(arguments) }
  window.gtag('js', new Date())
  window.gtag('config', MEASUREMENT_ID)

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
  document.head.appendChild(script)
}

// Stops the counting and removes its cookies, including any left from before
// we asked. They sit on the parent domain, which has to be named to clear them.
export function stopAnalytics() {
  if (MEASUREMENT_ID) window[`ga-disable-${MEASUREMENT_ID}`] = true
  const parts = window.location.hostname.split('.')
  const domains = ['', ...parts.slice(0, -1).map((_, i) => `; domain=.${parts.slice(i).join('.')}`)]
  document.cookie.split('; ').map((cookie) => cookie.split('=')[0]).filter((name) => /^_ga(_|$)/.test(name)).forEach((name) => {
    domains.forEach((domain) => { document.cookie = `${name}=; max-age=0; path=/${domain}` })
  })
}
