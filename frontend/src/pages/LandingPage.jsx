import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import SiteHeader from '../components/marketing/SiteHeader'
import SiteFooter from '../components/marketing/SiteFooter'
import {
  ACCENTS,
  ArrowLink,
  Button,
  Card,
  CardGrid,
  CardMark,
  CheckItem,
  CodeBlock,
  cx,
  Eyebrow,
  Icon,
  Section,
  Tabs,
  Tag,
} from '../components/ui/primitives'
import UptimeBadge from '../components/ui/UptimeBadge'
import {
  AlertRouting,
  EndpointBreakdown,
  HeroDashboard,
  IncidentTimeline,
  MonitorTable,
  ResponseTimeChart,
  SSLCard,
  StatusPagePreview,
  UptimeBars,
} from '../components/mocks'
import ToolkitCard, { SectionDivider } from '../components/marketing/ToolkitCard'
import { CTA } from '../data/nav'
import { STACK_MARK_PATHS } from '../data/stackMarks'
import {
  ARCHITECTURE,
  COMPARE,
  HERO,
  RESOURCES,
  ROWS,
  STACK,
  TOOLKIT,
  VALUE_BAND,
} from '../data/copy/home'

/**
 * Homepage. Section rhythm deliberately varies — hero, strip, tabs,
 * alternating rows, split comparison, architecture, resource grid, value band
 * — rather than repeating one heading-plus-grid block down the page.
 *
 * Copy lives in src/data/copy/home.js; links live in src/data/nav.js.
 */

/* ── S1 ────────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="grid-texture relative overflow-hidden border-b border-line">
      <div className="relative mx-auto w-full max-w-container px-6 pb-16 pt-12 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-5">
            <Eyebrow dot="up">{HERO.eyebrow}</Eyebrow>

            <h1 className="mt-5 text-display-xl text-balance text-ink-0">{HERO.headline}</h1>

            <p className="mt-6 max-w-measure text-body-lg text-ink-1">{HERO.sub}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" to={CTA.primary.to}>
                {CTA.primary.label}
              </Button>
              <Button size="lg" variant="secondary" to={CTA.secondary.to}>
                {CTA.secondary.label} →
              </Button>
            </div>

            <div className="mt-8 max-w-md">
              <CodeBlock lang="shell" compact code={`$ ${HERO.command}`} />
              <p className="mt-2 text-xs leading-relaxed text-ink-3">{HERO.commandNote}</p>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            {/* Horizontal scroll inside the frame below 1024px rather than
                squeezing a dashboard into a phone width. */}
            <div className="-mx-6 overflow-x-auto px-6 lg:mx-0 lg:overflow-visible lg:px-0">
              <HeroDashboard className="min-w-[48rem] lg:min-w-0" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── S2 ────────────────────────────────────────────────────────────────── */

function StackMark({ item, duplicate }) {
  return (
    <li
      // The spacing is the item's own right padding rather than a flex `gap`
      // on the track. With a gap, ten items carry only nine gaps, so the
      // track is not exactly two periods wide and -50% lands half a gap off —
      // the loop visibly hitches once per cycle. As padding, every item is
      // identical and -50% is exactly one period.
      className="flex shrink-0 items-center gap-2.5 pr-10"
      // The second pass exists only to make the loop seamless. Hiding it keeps
      // a screen reader from announcing the stack twice.
      aria-hidden={duplicate || undefined}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current text-ink-2" aria-hidden="true">
        <path d={STACK_MARK_PATHS[item.slug]} />
      </svg>
      <span className="whitespace-nowrap text-sm font-medium text-ink-1">{item.name}</span>
      <span className="whitespace-nowrap font-mono text-[0.6875rem] text-ink-3">{item.role}</span>
    </li>
  )
}

const EDGE_FADE =
  'linear-gradient(to right, transparent, #000 3rem, #000 calc(100% - 3rem), transparent)'

function StackStrip() {
  // Two passes over the same list. The track is its natural (double) width and
  // animates to -50%, which lands on a frame identical to the start, so the
  // loop has no visible seam.
  const lane = [...STACK.items, ...STACK.items]

  return (
    <section className="border-b border-line bg-surface-1" aria-label="Technology stack">
      <div className="mx-auto flex w-full max-w-container flex-col gap-4 py-7 lg:flex-row lg:items-center lg:gap-8">
        <Eyebrow className="shrink-0 px-6 lg:pl-8 lg:pr-0">{STACK.eyebrow}</Eyebrow>

        <div
          className="marquee relative min-w-0 flex-1 overflow-hidden"
          style={{ maskImage: EDGE_FADE, WebkitMaskImage: EDGE_FADE }}
        >
          <ul
            className="marquee-track flex w-max items-center"
            // Paced by item count, so adding a mark lengthens the loop rather
            // than speeding every mark up.
            style={{ '--marquee-duration': `${STACK.items.length * 7}s` }}
          >
            {lane.map((item, i) => (
              <StackMark
                key={`${item.slug}-${i}`}
                item={item}
                duplicate={i >= STACK.items.length}
              />
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/* ── S3 ────────────────────────────────────────────────────────────────── */

const PANEL_MOCKS = {
  Monitor: <MonitorTable compact />,
  Diagnose: <EndpointBreakdown />,
  Communicate: <StatusPagePreview />,
  Integrate: <AlertRouting />,
}

const TAB_MOCKS = {
  Monitor: (
    <div className="space-y-4">
      <SSLCard />
    </div>
  ),
  Diagnose: (
    <div className="space-y-4">
      <IncidentTimeline />
    </div>
  ),
  Communicate: (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-surface-2 p-4">
        <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-2">
          README badge
        </p>
        <div className="mt-3 flex items-center gap-4">
          <UptimeBadge uptime={99.98} scale={1.4} />
        </div>
        <CodeBlock
          className="mt-3"
          compact
          lang="markdown"
          code={'![uptime](https://api.pingbeat.in/api/monitors/42/badge/)'}
        />
      </div>
    </div>
  ),
  Integrate: (
    <div className="space-y-4">
      <CodeBlock
        filename="pingbeat_sdk"
        lang="shell"
        code={
          '$ pip install -r requirements.txt\n# settings.py\nMIDDLEWARE += ["pingbeat_sdk.PingBeatMiddleware"]\nPINGBEAT_API_KEY = "pb_live_..."'
        }
      />
    </div>
  ),
}

function Toolkit() {
  return (
    <Section id="toolkit" alt eyebrow={TOOLKIT.eyebrow} heading={TOOLKIT.heading}>
      <Tabs tabs={Object.keys(TOOLKIT.tabs)}>
        {(tab) => {
          const panel = TOOLKIT.panels[tab]
          return (
            <div className="space-y-6">
              <ToolkitCard
                title={panel.title}
                tags={panel.tags}
                lead={panel.lead}
                body={panel.body}
                cta={panel.cta}
                mock={PANEL_MOCKS[tab]}
              />
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-1">{TAB_MOCKS[tab]}</div>
                <CardGrid className="grid min-w-0 gap-4 sm:grid-cols-2 lg:col-span-2">
                {TOOLKIT.tabs[tab].cards.map((card, i) => (
                  <Card
                    key={card.title}
                    accent={card.accent}
                    seed={i + 1}
                    tag={card.tag}
                    title={card.title}
                    interactive
                    footer={<ArrowLink to={card.to}>{card.cta}</ArrowLink>}
                  >
                    {card.body}
                  </Card>
                ))}
                </CardGrid>
              </div>
            </div>
          )
        }}
      </Tabs>
    </Section>
  )
}

/* ── S4 ────────────────────────────────────────────────────────────────── */

const ROW_MOCKS = {
  uptime: <UptimeBars />,
  apm: <ResponseTimeChart />,
  'status-pages': <StatusPagePreview />,
}

function FeatureRow({ row, flipped }) {
  return (
    <div id={row.id} className="scroll-mt-24 border-b border-line py-16 last:border-0 lg:py-20">
      <div className="mx-auto grid w-full max-w-container items-center gap-10 px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div className={cx('min-w-0', flipped && 'lg:order-2')}>
          <Eyebrow>{row.eyebrow}</Eyebrow>
          <h2 className="mt-4 text-display-md text-balance text-ink-0">{row.heading}</h2>
          <p className="mt-4 max-w-xl leading-relaxed text-ink-1">{row.body}</p>
          <ul className="mt-6 space-y-3">
            {row.points.map((point) => (
              <CheckItem key={point}>{point}</CheckItem>
            ))}
          </ul>
          <div className="mt-7">
            <ArrowLink to={row.cta.to}>{row.cta.label}</ArrowLink>
          </div>
        </div>
        <div className={cx('min-w-0', flipped && 'lg:order-1')}>{ROW_MOCKS[row.id]}</div>
      </div>
    </div>
  )
}

/* ── S5 ────────────────────────────────────────────────────────────────── */

function SelfHostedCompare() {
  return (
    <Section id="self-hosted" alt eyebrow={COMPARE.eyebrow} heading={COMPARE.heading}>
      <div className="grid gap-4 lg:grid-cols-2">
        {COMPARE.columns.map((column) => {
          const brand = column.tone === 'brand'
          return (
            <div
              key={column.title}
              className={cx(
                'rounded-lg border p-6',
                brand ? 'border-brand-600/40 bg-brand-950/25' : 'border-line bg-surface-2'
              )}
            >
              <h3 className={cx('text-heading', brand ? 'text-brand-400' : 'text-ink-2')}>
                {column.title}
              </h3>
              <ul className="mt-5 space-y-3.5">
                {column.points.map((point) => (
                  <li key={point} className="flex gap-3 text-sm leading-relaxed">
                    <span
                      aria-hidden="true"
                      className={cx(
                        'mt-[0.45rem] h-px w-3 shrink-0',
                        brand ? 'bg-brand-500' : 'bg-line-strong'
                      )}
                    />
                    <span className={brand ? 'text-ink-1' : 'text-ink-2'}>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      <CardGrid className="mt-10 grid gap-4 border-t border-line pt-10 md:grid-cols-3">
        {COMPARE.benefits.map((benefit, i) => (
          <div
            key={benefit.title}
            className="card-accent rounded-lg border border-line bg-surface-2 p-5"
            style={{ '--accent-rgb': ACCENTS[benefit.accent].rgb }}
          >
            <div className="flex items-start justify-between gap-4">
              <Icon
                name={benefit.icon}
                className={cx('h-5 w-5 shrink-0', ACCENTS[benefit.accent].text)}
              />
              <CardMark accent={benefit.accent} seed={i + 3} className="-mr-1 shrink-0" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-ink-0">{benefit.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{benefit.body}</p>
          </div>
        ))}
      </CardGrid>
    </Section>
  )
}

/* ── S6 ────────────────────────────────────────────────────────────────── */

// The real pipeline, read off docker-compose.yml and config/celery.py.
const PIPELINE = [
  { name: 'Celery Beat', note: 'dispatches every 30s' },
  { name: 'Check workers', note: 'HTTP + SSL' },
  { name: 'PostgreSQL', note: 'results, incidents' },
  { name: 'Django / DRF', note: 'the API' },
]

const FANOUT = [
  { name: 'Dashboard', note: 'React' },
  { name: 'Alert channels', note: 'email, Slack, Discord, webhook' },
  { name: 'Status pages', note: 'public + badges' },
]

function Architecture() {
  return (
    <Section id="architecture" eyebrow={ARCHITECTURE.eyebrow} heading={ARCHITECTURE.heading} lead={ARCHITECTURE.body}>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="rounded-lg border border-line bg-surface-2 p-6">
          <ol className="space-y-0">
            {PIPELINE.map((node, i) => (
              <li key={node.name}>
                <div className="flex items-baseline justify-between gap-4 rounded-md border border-line bg-surface-1 px-4 py-3">
                  <span className="text-sm font-medium text-ink-0">{node.name}</span>
                  <span className="font-mono text-[0.6875rem] text-ink-3">{node.note}</span>
                </div>
                {i < PIPELINE.length - 1 && (
                  <div className="flex justify-center py-1" aria-hidden="true">
                    <span className="block h-4 w-px shrink-0 bg-line-strong" />
                  </div>
                )}
              </li>
            ))}
          </ol>

          <div className="mt-5 border-t border-dashed border-line pt-5">
            <p className="mb-3 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-3">
              Reads from the API
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {FANOUT.map((node) => (
                <div key={node.name} className="rounded-md border border-line bg-surface-1 px-3 py-2.5">
                  <p className="text-xs font-medium text-ink-0">{node.name}</p>
                  <p className="mt-1 font-mono text-[0.625rem] leading-snug text-ink-3">{node.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <CodeBlock lang="yaml" filename="docker-compose.yml" code={ARCHITECTURE.compose} />
          <div className="mt-4">
            <ArrowLink to="/self-hosting">Read the self-hosting guide</ArrowLink>
          </div>
        </div>
      </div>
    </Section>
  )
}

/* ── S7 ────────────────────────────────────────────────────────────────── */

/*
 * One accent per resource card, so the row reads as four distinct things
 * rather than one block repeated. Mapped to the subject: the SDK docs take
 * the APM blue, the install guide the brand green, the comparison the SSL
 * violet, the repo a neutral amber.
 */
const RESOURCE_ACCENTS = ['info', 'brand', 'ssl', 'degraded']

/**
 * Generated artwork per card: a deterministic geometric mark in the card's
 * accent. Consistent system, no stock imagery and no AI imagery.
 */
function ResourceMark({ index }) {
  const rgb = ACCENTS[RESOURCE_ACCENTS[index % RESOURCE_ACCENTS.length]].rgb
  return (
    <svg viewBox="0 0 120 48" className="h-12 w-full" aria-hidden="true" preserveAspectRatio="none">
      {Array.from({ length: 12 }, (_, i) => {
        // Deterministic from the index: a fixed pseudo-waveform, not random.
        const h = 8 + ((i * 7 + index * 13) % 32)
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={48 - h}
            width="6"
            height={h}
            rx="1"
            fill={`rgb(${rgb} / ${0.3 + ((i + index) % 4) * 0.2})`}
          />
        )
      })}
    </svg>
  )
}

function Resources() {
  return (
    <Section cream eyebrow="Resources" heading="Where to go next.">
      <CardGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {RESOURCES.map((resource, i) => {
          const inner = (
            <>
              <div className="overflow-hidden rounded-md border border-on-cream/10 bg-on-cream/[0.04] p-3">
                <ResourceMark index={i} />
              </div>
              <div className="mt-4 flex flex-1 flex-col items-start">
                <Tag className="border-on-cream/25 text-on-cream-2">{resource.kind}</Tag>
                <h3 className="mt-3 text-sm font-semibold leading-snug text-on-cream">
                  {resource.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-on-cream-2">{resource.body}</p>
              </div>
            </>
          )
          const className =
            'card-accent group flex flex-col rounded-lg border border-on-cream/10 bg-cream-2/50 p-4 hover:border-on-cream/25'
          const style = { '--accent-rgb': ACCENTS[RESOURCE_ACCENTS[i]].rgb }

          return resource.href ? (
            <a
              key={resource.title}
              href={resource.href}
              target="_blank"
              rel="noreferrer"
              className={className}
              style={style}
            >
              {inner}
            </a>
          ) : (
            <Link key={resource.title} to={resource.to} className={className} style={style}>
              {inner}
            </Link>
          )
        })}
      </CardGrid>
    </Section>
  )
}

/* ── S8 ────────────────────────────────────────────────────────────────── */

function ValueBand() {
  return (
    <section className="grid-texture relative overflow-hidden border-t border-line bg-surface-1">
      <div className="relative mx-auto w-full max-w-container px-6 py-16 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="text-display-lg uppercase text-ink-0">
            {VALUE_BAND.lines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>
          <div className="lg:max-w-sm">
            <p className="text-ink-1">{VALUE_BAND.sub}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" to={CTA.primary.to}>
                {CTA.primary.label}
              </Button>
              <Button size="lg" variant="secondary" to="/apm/doc">
                Read the docs
              </Button>
            </div>
          </div>
        </div>

        <CardGrid className="mt-14 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {VALUE_BAND.tiles.map((tile) => (
            <div
              key={tile.name}
              className="card-accent bg-surface-1 p-5"
              style={{ '--accent-rgb': ACCENTS[tile.accent].rgb }}
            >
              <Icon name={tile.icon} className={cx('h-5 w-5', ACCENTS[tile.accent].text)} />
              <h3 className="mt-3 text-sm font-semibold text-ink-0">{tile.name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{tile.body}</p>
            </div>
          ))}
        </CardGrid>
      </div>
    </section>
  )
}

/* ── Page ──────────────────────────────────────────────────────────────── */

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: 'PingBEAT',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Docker, Linux',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description:
        'Self-hosted uptime monitoring, APM, alerting and status pages. HTTP checks with status, keyword and response-time assertions, SSL expiry tracking, automatic incident records, and per-endpoint p95/p99 metrics.',
      downloadUrl: 'https://github.com/UttamKuma04/pingbeat',
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How often does PingBEAT check a monitor?',
          acceptedAnswer: {
            '@type': 'Answer',
            // Precise rather than the old "every 30 seconds", which the
            // 300s default contradicted.
            text: 'Celery Beat dispatches a check task every 30 seconds and runs any monitor whose own interval has elapsed. Each monitor sets its own interval in seconds; the default on a new monitor is 300 seconds.',
          },
        },
        {
          '@type': 'Question',
          name: 'What can PingBEAT check?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'HTTP and HTTPS endpoints using GET, POST, PUT, DELETE or HEAD, with custom headers and request body. A check can assert on the response status code, a keyword in the response body, or a maximum response time.',
          },
        },
        {
          '@type': 'Question',
          name: 'Where can PingBEAT send alerts?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Email, a Slack incoming webhook, a Discord channel webhook, or a custom webhook URL. The channel is configured per monitor.',
          },
        },
        {
          '@type': 'Question',
          name: 'How is PingBEAT installed?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'With Docker Compose. One file brings up PostgreSQL, Redis, the Django API, a Celery worker, the Celery Beat scheduler and the web frontend.',
          },
        },
        {
          '@type': 'Question',
          name: 'Does PingBEAT include application performance monitoring?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. An SDK for Django, FastAPI, Flask and Express reports one record per request. PingBEAT aggregates them per endpoint into p95 and p99 latency, error rate, requests per minute and Apdex.',
          },
        },
      ],
    },
  ],
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-0">
      <SeoHead
        title="PingBEAT — self-hosted uptime monitoring, APM and status pages"
        description="Self-hosted uptime monitoring with HTTP checks on a 30-second tick, SSL expiry tracking, automatic incident records, per-endpoint APM and public status pages. Runs on your own server from one Docker Compose file."
        canonical="https://pingbeat.in/"
        jsonLd={JSON_LD}
      />

      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <SiteHeader />

      <main id="main" className="flex-1">
        <Hero />
        <StackStrip />
        <SectionDivider accent="brand" />
        <Toolkit />

        <div>
          {ROWS.map((row, i) => (
            <FeatureRow key={row.id} row={row} flipped={i % 2 === 1} />
          ))}
        </div>

        <SelfHostedCompare />
        <Architecture />
        <SectionDivider accent="info" />
        <Resources />
        <SectionDivider accent="brand" />
        <ValueBand />
      </main>

      <SiteFooter />
    </div>
  )
}
