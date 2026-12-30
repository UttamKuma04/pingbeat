import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getPublicStatus } from '../services/api'
import SeoHead from '../components/SeoHead'
import { formatSpan } from '../utils/duration'
import { daysUntil, formatWhen } from '../utils/when'
import './landing.css'
import './site.css'
import { plainReason } from '../utils/reason'

const DAY_WORDS = { UP: 'no problems', DOWN: 'had an outage', NO_DATA: 'no record' }

// Dates arrive as YYYY-MM-DD. Read as local, so they don't slip back a day
// for anyone west of Greenwich.
const dayLabel = (date) => new Date(`${date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })

function serviceState(monitor) {
  if (monitor.is_active === false) return ['paused', 'Paused']
  if (monitor.is_up === true) return ['up', 'Working']
  if (monitor.is_up === false) return ['down', 'Down']
  return ['new', 'Not checked yet']
}

function headline(monitors) {
  const watched = monitors.filter((m) => m.is_active !== false)
  const down = watched.filter((m) => m.is_up === false)
  if (down.length === 1) return ['down', `${down[0].name} is down.`]
  if (down.length > 1) return ['down', `${down.length} services are down.`]
  if (!monitors.length) return ['quiet', 'Nothing is listed here yet.']
  if (!watched.length) return ['quiet', 'Checks are paused.']
  if (watched.some((m) => m.is_up !== true)) return ['quiet', 'Waiting for the first checks.']
  return ['up', 'Everything is working.']
}

// Checks are only kept for so long, so the oldest of the 90 days sent are often
// blank. Start at the first day with a record, but show at least a month.
function daysOnRecord(days) {
  const first = days.findIndex((d) => d.status !== 'NO_DATA')
  return days.slice(Math.min(first === -1 ? days.length : first, days.length - 30))
}

function Service({ monitor }) {
  const [picked, setPicked] = useState(null)
  const [state, word] = serviceState(monitor)
  const days = daysOnRecord(monitor.status_history || [])
  const day = picked === null ? null : days[picked]
  const outages = days.filter((d) => d.status === 'DOWN').length
  const certDays = monitor.ssl_expiry ? daysUntil(monitor.ssl_expiry) : null

  return (
    <li className="st-service">
      <div className="st-service-head">
        <h3>{monitor.name}</h3>
        <strong className={`st-state is-${state}`}>{word}</strong>
      </div>
      <div
        className="st-days"
        role="img"
        aria-label={`Last ${days.length} days: ${outages === 0 ? 'no outages recorded' : `outages on ${outages} ${outages === 1 ? 'day' : 'days'}`}`}
        onMouseLeave={() => setPicked(null)}
      >
        {days.map((d, i) => <i key={d.date} className={`is-${d.status.toLowerCase()}`} onMouseEnter={() => setPicked(i)} onClick={() => setPicked(i)} />)}
      </div>
      <div className="st-service-foot">
        <span>{day ? `${dayLabel(day.date)}: ${DAY_WORDS[day.status] || DAY_WORDS.NO_DATA}` : `Last ${days.length} days`}</span>
        <span>{typeof monitor.sla_90d === 'number' ? `Up ${monitor.sla_90d}% of the time on record` : 'No record yet'}</span>
      </div>
      <p className="st-service-more">
        <span className="st-wrap">{monitor.url}</span>
        {certDays !== null && (
          <span>{certDays < 0 ? 'Certificate has expired' : `Certificate good for ${certDays} more ${certDays === 1 ? 'day' : 'days'}`}</span>
        )}
      </p>
    </li>
  )
}

function StatusPage() {
  const { slug } = useParams()
  const [data, setData] = useState(null)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    let current = true
    setData(null)
    setFailure('')
    getPublicStatus(slug)
      .then((res) => { if (current) setData(res.data) })
      .catch((err) => { if (current) setFailure(err.response?.status === 404 ? 'missing' : 'offline') })
    return () => { current = false }
  }, [slug])

  if (failure) {
    return (
      <div className="lp st-status">
        {/* A missing page must not inherit the site-wide "index, follow". */}
        <SeoHead title="Status page unavailable | PingBEAT" description="This status page is private or doesn’t exist." robots="noindex, follow" />
        <main className="st-status-body">
          <h1>{failure === 'missing' ? 'There’s no public status page here.' : 'We couldn’t load this page.'}</h1>
          <p>
            {failure === 'missing'
              ? 'It may be private, or the address may be slightly off. Check it with whoever sent you.'
              : 'Try again in a moment.'}
          </p>
        </main>
      </div>
    )
  }

  if (!data) {
    return <div className="lp st-status"><main className="st-status-body"><p role="status">Loading…</p></main></div>
  }

  const canonical = `https://www.pingbeat.in/status/${slug}`
  const description = `Whether ${data.title} is working right now, and how it has been doing lately.`
  const [tone, line] = headline(data.monitors)
  const checked = data.monitors.map((m) => m.last_checked).filter(Boolean).sort().pop()

  return (
    <div className="lp st-status">
      <SeoHead
        title={`${data.title} status`}
        description={description}
        canonical={canonical}
        robots="index, follow"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `${data.title} status`,
          description,
          url: canonical,
          isPartOf: { '@type': 'WebSite', name: 'PingBEAT', url: 'https://www.pingbeat.in' },
        }}
      />
      <header className={`st-status-now is-${tone}`}>
        <div>
          <p>{data.title}</p>
          <h1>{line}</h1>
          {checked && <p>Last checked {formatWhen(checked)}</p>}
        </div>
      </header>

      <main className="st-status-body">
        {data.active_incidents.length > 0 && (
          <section className="st-outages">
            <h2>Happening now</h2>
            <ul>
              {data.active_incidents.map((incident) => (
                <li key={incident.id}>
                  <strong>{incident.monitor_name}</strong> has been down for{' '}
                  {formatSpan((Date.now() - new Date(incident.started_at)) / 1000)}, since {formatWhen(incident.started_at)}.
                  {incident.error_message && <span className="st-wrap">{plainReason(incident.error_message)}.</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {data.monitors.length > 0 && (
          <section>
            <h2>Services</h2>
            <ul>{data.monitors.map((m) => <Service key={m.id} monitor={m} />)}</ul>
          </section>
        )}
      </main>

      <footer className="st-status-foot">Checked by <Link to="/">PingBEAT</Link></footer>
    </div>
  )
}

export default StatusPage
