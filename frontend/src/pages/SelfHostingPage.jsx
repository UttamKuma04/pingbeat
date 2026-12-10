import React from 'react'
import SeoHead from '../components/SeoHead'
import SiteHeader from '../components/marketing/SiteHeader'
import SiteFooter from '../components/marketing/SiteFooter'
import {
  ArrowLink,
  Button,
  CheckItem,
  CodeBlock,
  Eyebrow,
  Icon,
  Section,
  Tag,
} from '../components/ui/primitives'
import { CTA, GITHUB_URL } from '../data/nav'

/**
 * The install guide.
 *
 * Every fact on this page is read off docker-compose.yml, backend/Dockerfile
 * and backend/requirements.txt. Nothing here is a guess — in particular there
 * is no "ready in N minutes" claim, because nobody has timed a cold install.
 */

const SERVICES = [
  { name: 'postgres', role: 'Check results, incidents, APM metrics', image: 'postgres:16-alpine' },
  { name: 'redis', role: 'Celery broker and response cache', image: 'redis:7-alpine' },
  { name: 'backend', role: 'Django + DRF API, served by gunicorn', image: 'built locally' },
  { name: 'celery', role: 'Runs checks, delivers alerts, rolls up APM', image: 'built locally' },
  { name: 'celery-beat', role: '30s dispatcher, APM rollups, log cleanup', image: 'built locally' },
  { name: 'frontend', role: 'Dashboard, status pages, badges', image: 'built locally' },
]

const STEPS = [
  {
    n: '01',
    title: 'Clone the repository',
    body: 'Everything the stack needs is in the repo, including the compose file.',
    lang: 'shell',
    code: '$ git clone https://github.com/UttamKuma04/pingbeat.git\n$ cd pingbeat',
  },
  {
    n: '02',
    title: 'Replace the development defaults',
    // There is no .env.example in the repo — dev credentials are inline in
    // docker-compose.yml. Telling people to copy a file that does not exist
    // would be the first thing that fails for them.
    body: 'docker-compose.yml ships working local credentials and DEBUG=True so a fresh clone runs without configuration. Before exposing it, change SECRET_KEY, the Postgres password and ALLOWED_HOSTS, and add SMTP details if you want email alerts.',
    lang: 'yaml',
    code: 'backend:\n  environment:\n    - DEBUG=False\n    - SECRET_KEY=<generate one>\n    - ALLOWED_HOSTS=status.example.com',
  },
  {
    n: '03',
    title: 'Bring the stack up',
    body: 'Compose builds the three local images and starts all six services. Migrations run on the backend container before gunicorn binds.',
    lang: 'shell',
    code: '$ docker compose up -d --build\n$ docker compose exec backend python manage.py createsuperuser',
  },
]

const REQUIREMENTS = [
  'A host that can run Docker and the Compose plugin',
  'Postgres 16 and Redis 7 come from the compose file — no separate install',
  'Outbound HTTPS, so workers can reach the endpoints you monitor',
  'SMTP credentials if you want email alerts; Slack, Discord and webhook alerts need none',
]

export default function SelfHostingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-0">
      <SeoHead
        title="Self-host PingBEAT — install guide"
        description="Run PingBEAT on your own server with Docker Compose: six services, what they do, how to bring them up, and how to upgrade without losing check history."
        canonical="https://pingbeat.in/self-hosting"
      />

      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <SiteHeader />

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="grid-texture relative overflow-hidden border-b border-line">
          <div className="relative mx-auto w-full max-w-container px-6 py-16 lg:px-8 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="min-w-0 lg:col-span-6">
                <Eyebrow>Self-hosting</Eyebrow>
                <h1 className="mt-5 text-display-lg text-balance text-ink-0">
                  One compose file. Six services. Your database.
                </h1>
                <p className="mt-6 max-w-measure text-body-lg text-ink-1">
                  PingBEAT is not a hosted product with a self-hosted option bolted on. The
                  compose file is how it runs — the same six services back the dashboard,
                  the status pages and the badge endpoint.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button size="lg" href={GITHUB_URL}>
                    Get the source
                  </Button>
                  <Button size="lg" variant="secondary" to={CTA.primary.to}>
                    Try the hosted instance
                  </Button>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-6">
                <CodeBlock
                  lang="shell"
                  filename="install"
                  code={
                    '$ git clone https://github.com/UttamKuma04/pingbeat.git\n$ cd pingbeat\n$ docker compose up -d --build'
                  }
                />
                <p className="mt-3 text-xs leading-relaxed text-ink-3">
                  Build time depends on your host and network — the three local images are
                  compiled from source on first run.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* What comes up */}
        <Section
          alt
          eyebrow="What comes up"
          heading="Six services, and what each one is for."
          lead="Read off docker-compose.yml. Nothing runs that is not in this list."
        >
          <div className="overflow-x-auto rounded-lg border border-line bg-surface-2">
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Service', 'Responsibility', 'Image'].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-5 py-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-ink-3"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SERVICES.map((service) => (
                  <tr key={service.name} className="border-b border-line last:border-0">
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-sm text-brand-400">{service.name}</span>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-ink-1">{service.role}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-ink-3">{service.image}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* Steps */}
        <Section eyebrow="Install" heading="Three steps from clone to running.">
          <div className="space-y-4">
            {STEPS.map((step) => (
              <div
                key={step.n}
                className="grid gap-6 rounded-lg border border-line bg-surface-2 p-6 lg:grid-cols-12 lg:gap-10"
              >
                <div className="min-w-0 lg:col-span-5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-sm text-ink-3">{step.n}</span>
                    <h3 className="text-heading text-ink-0">{step.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-1">{step.body}</p>
                </div>
                <div className="min-w-0 lg:col-span-7">
                  <CodeBlock lang={step.lang} code={step.code} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Requirements + operations */}
        <Section alt eyebrow="Before you start" heading="What the host needs.">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <ul className="space-y-3">
                {REQUIREMENTS.map((requirement) => (
                  <CheckItem key={requirement}>{requirement}</CheckItem>
                ))}
              </ul>
              <div className="mt-6 rounded-md border border-degraded/40 bg-degraded/10 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-degraded">
                  <Icon name="shield" className="h-4 w-4" />
                  Sizing is not published yet
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-1">
                  Minimum CPU and RAM depend on how many monitors you run and how often. No
                  benchmark has been published, so this guide does not quote a figure it
                  cannot support.
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <div className="mb-3 flex items-center gap-3">
                  <Tag>Upgrade</Tag>
                </div>
                <CodeBlock
                  lang="shell"
                  code={'$ git pull\n$ docker compose up -d --build\n# migrations run on backend start'}
                />
              </div>
              <div>
                <div className="mb-3 flex items-center gap-3">
                  <Tag>Back up</Tag>
                </div>
                <CodeBlock
                  lang="shell"
                  code={'$ docker compose exec postgres \\\n    pg_dump -U postgres pingbeat > backup.sql'}
                />
                <p className="mt-3 text-xs leading-relaxed text-ink-3">
                  Postgres holds every monitor, check result, incident and APM metric. Back
                  it up and you have backed up PingBEAT.
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* Closing */}
        <section className="border-t border-line bg-surface-1">
          <div className="mx-auto w-full max-w-container px-6 py-16 lg:px-8 lg:py-20">
            <h2 className="max-w-2xl text-display-md text-balance text-ink-0">
              Not ready to run your own?
            </h2>
            <p className="mt-4 max-w-xl leading-relaxed text-ink-1">
              The hosted instance at pingbeat.in runs the same code from the same compose
              file. Start there, export later.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Button size="lg" to={CTA.primary.to}>
                {CTA.primary.label}
              </Button>
              <ArrowLink to="/apm/doc">Read the APM SDK docs</ArrowLink>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
