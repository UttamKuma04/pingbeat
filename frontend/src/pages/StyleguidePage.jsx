import React from 'react'
import SeoHead from '../components/SeoHead'
import {
  ArrowLink,
  Button,
  Card,
  CheckItem,
  CodeBlock,
  Eyebrow,
  Icon,
  MetricTile,
  Section,
  StatusDot,
  StatusLabel,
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

/**
 * Internal reference for the design system — every token, primitive variant
 * and product mock on one page, so regressions are visible in one screenshot.
 *
 * noindex, and excluded from the sitemap. Not linked from anywhere in the
 * site navigation.
 */

const SURFACES = ['bg-0', 'bg-1', 'bg-2', 'bg-3']
const INKS = ['fg-0', 'fg-1', 'fg-2', 'fg-3']
const BRAND = ['brand-400', 'brand-500', 'brand-600', 'brand-950']
const DATA = ['up', 'degraded', 'down', 'info', 'ssl']

function Swatch({ token }) {
  return (
    <div className="rounded-md border border-line p-2">
      <div className="h-12 rounded-sm border border-line" style={{ background: `var(--${token})` }} />
      <p className="mt-2 font-mono text-[0.6875rem] text-ink-2">--{token}</p>
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-line py-4 last:border-0">
      <span className="w-40 shrink-0 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-3">
        {label}
      </span>
      {children}
    </div>
  )
}

export default function StyleguidePage() {
  return (
    <div className="min-h-screen bg-surface-0">
      <SeoHead title="Styleguide — PingBEAT" robots="noindex, nofollow" />

      <Section eyebrow="Internal" heading="Design system" lead="Tokens, primitives and product mocks. Not linked publicly; noindex.">
        <div className="space-y-12">
          <div>
            <Eyebrow className="mb-4">Surfaces</Eyebrow>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SURFACES.map((t) => <Swatch key={t} token={t} />)}
            </div>
          </div>

          <div>
            <Eyebrow className="mb-4">Text</Eyebrow>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {INKS.map((t) => <Swatch key={t} token={t} />)}
            </div>
          </div>

          <div>
            <Eyebrow className="mb-4">Brand</Eyebrow>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {BRAND.map((t) => <Swatch key={t} token={t} />)}
            </div>
          </div>

          <div>
            <Eyebrow className="mb-4">Data</Eyebrow>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {DATA.map((t) => <Swatch key={t} token={t} />)}
            </div>
          </div>
        </div>
      </Section>

      <Section alt eyebrow="Type scale" heading="Typography">
        <div className="space-y-6">
          <p className="text-display-xl text-ink-0">display-xl</p>
          <p className="text-display-lg text-ink-0">display-lg</p>
          <p className="text-display-md text-ink-0">display-md</p>
          <p className="text-heading text-ink-0">heading</p>
          <p className="text-body-lg text-ink-1">body-lg — hero sub-copy and lead paragraphs</p>
          <p className="text-base text-ink-1">base — default body text</p>
          <p className="text-sm text-ink-2">small — captions and nav descriptors</p>
          <p className="font-mono text-eyebrow uppercase text-ink-2">eyebrow — mono, letter-spaced</p>
          <p className="font-mono text-metric tabular text-ink-0">142ms</p>
        </div>
      </Section>

      <Section eyebrow="Primitives" heading="Components">
        <div className="divide-y divide-line">
          <Row label="Button / primary">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
            <Button disabled>Disabled</Button>
          </Row>
          <Row label="Button / secondary">
            <Button variant="secondary" size="sm">Small</Button>
            <Button variant="secondary">Medium</Button>
            <Button variant="secondary" size="lg">Large</Button>
          </Row>
          <Row label="Button / ghost">
            <Button variant="ghost">Ghost</Button>
            <ArrowLink to="/">Arrow link</ArrowLink>
          </Row>
          <Row label="Tag">
            <Tag>reduce mttr</Tag>
            <Tag tone="brand">new</Tag>
          </Row>
          <Row label="StatusDot">
            <StatusLabel status="up" pulse>Up</StatusLabel>
            <StatusLabel status="degraded">Degraded</StatusLabel>
            <StatusLabel status="down">Down</StatusLabel>
            <StatusLabel status="paused">Paused</StatusLabel>
          </Row>
          <Row label="Badge">
            <UptimeBadge uptime={99.98} />
            <UptimeBadge uptime={97.2} />
            <UptimeBadge uptime={88.4} />
          </Row>
          <Row label="Icons">
            {['check', 'shield', 'pulse', 'bell', 'globe', 'server', 'lock', 'code', 'clock', 'database', 'arrows', 'badge'].map((n) => (
              <Icon key={n} name={n} className="h-5 w-5 text-ink-1" />
            ))}
          </Row>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Card tag="detect faster" title="Card" footer={<ArrowLink to="/">Explore</ArrowLink>} interactive>
            A bordered panel with a tag row, title, body and footer link.
          </Card>
          <MetricTile label="Uptime 30d" value="99.94" unit="%" delta="+0.03" deltaTone="good" />
          <div className="rounded-md border border-line bg-surface-2 p-5">
            <ul className="space-y-2">
              <CheckItem>Checklist item with a mono check</CheckItem>
              <CheckItem>Never an emoji</CheckItem>
            </ul>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <CodeBlock lang="shell" code={'$ docker compose up -d --build\n# six services: postgres, redis, django, celery, beat, web'} />
          <CodeBlock lang="yaml" filename="docker-compose.yml" code={'services:\n  celery-beat:\n    command: celery -A config beat\n    depends_on:\n      - redis'} />
        </div>

        <div className="mt-10">
          <Eyebrow className="mb-4">Tabs (arrow keys, Home/End)</Eyebrow>
          <Tabs tabs={['Monitor', 'Diagnose', 'Communicate', 'Integrate']}>
            {(tab) => <p className="text-ink-1">Panel content for {tab}.</p>}
          </Tabs>
        </div>
      </Section>

      <Section alt eyebrow="Product mocks" heading="Coded, deterministic, sample data">
        <div className="space-y-6">
          <HeroDashboard />
          <div className="grid gap-6 lg:grid-cols-2">
            <UptimeBars />
            <SSLCard />
            <IncidentTimeline />
            <StatusPagePreview />
            <EndpointBreakdown />
            <AlertRouting />
          </div>
          <ResponseTimeChart />
          <MonitorTable live={false} />
        </div>
      </Section>
    </div>
  )
}
