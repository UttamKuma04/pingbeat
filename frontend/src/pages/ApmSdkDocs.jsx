import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import SeoHead from '../components/SeoHead'

const ingestUrl = 'https://api.pingbeat.in/api/apm/ingest/'
const sdkPyUrl = 'https://pingbeat.in/sdk/pingbeat_sdk.py'
const sdkJsUrl = 'https://pingbeat.in/sdk/pingbeat_sdk.js'

const downloadPyBlock = [
  '# Download the single-file Python SDK into your project',
  `curl -O ${sdkPyUrl}`,
  '',
  '# Its only dependency:',
  'pip install requests',
].join('\n')

const downloadJsBlock = [
  '# Download the single-file Node SDK into your project',
  `curl -O ${sdkJsUrl}`,
  '',
  '# No dependencies: it uses global fetch (Node 18+) and falls back to http/https',
].join('\n')

const navSections = [
  ['introduction', 'Introduction'],
  ['quick-start', 'Quick Start'],
  ['download', 'Download the SDK'],
  ['configuration', 'Configuration'],
  ['payload', 'Payload Format'],
  ['openapi', 'OpenAPI & Swagger'],
  ['rate-limits', 'Rate Limits'],
  ['frameworks', 'Framework Setup'],
  ['verify', 'Verify Integration'],
  ['troubleshooting', 'Troubleshooting'],
]

const examples = {
  curl: {
    label: 'cURL',
    install: 'No SDK required',
    setup: [
      'curl -X POST "https://api.pingbeat.in/api/apm/ingest/" \\',
      '  -H "Content-Type: application/json" \\',
      '  -H "X-API-Key: pb_your_api_key_here" \\',
      "  -d '{",
      '    "metrics": [',
      '      {',
      '        "endpoint": "/manual-test",',
      '        "method": "GET",',
      '        "status_code": 200,',
      '        "response_time_ms": 12.34,',
      '        "timestamp": "2026-06-01T12:00:00+00:00"',
      '      }',
      '    ]',
      "  }'",
    ].join('\n'),
  },
  django: {
    label: 'Django',
    install: `curl -O ${sdkPyUrl} && pip install requests`,
    setup: [
      '# 1. Initialize the SDK (e.g., in settings.py or wsgi.py)',
      '#    pingbeat_sdk.py must sit on your Python path - see Download the SDK.',
      'import pingbeat_sdk as pingbeat',
      '',
      '# Reads PINGBEAT_APM_API_KEY / PINGBEAT_APM_INGEST_URL when omitted.',
      'pingbeat.init(',
      '    api_key="pb_your_api_key_here",',
      '    ingest_url="https://api.pingbeat.in/api/apm/ingest/",',
      ')',
      '',
      '# 2. Add to MIDDLEWARE list in settings.py',
      'MIDDLEWARE = [',
      '    "pingbeat_sdk.PingBeatDjangoMiddleware",',
      '    # ... other middleware ...',
      ']',
    ].join('\n'),
  },
  fastapi: {
    label: 'FastAPI',
    install: `curl -O ${sdkPyUrl} && pip install requests`,
    setup: [
      'from fastapi import FastAPI',
      'import pingbeat_sdk as pingbeat',
      '',
      'pingbeat.init(',
      '    api_key="pb_your_api_key_here",',
      '    ingest_url="https://api.pingbeat.in/api/apm/ingest/",',
      ')',
      '',
      'app = FastAPI()',
      'app.add_middleware(pingbeat.PingBeatFastAPIMiddleware)',
      '',
      '@app.get("/")',
      'async def root():',
      '    return {"status": "ok"}',
    ].join('\n'),
  },
  flask: {
    label: 'Flask',
    install: `curl -O ${sdkPyUrl} && pip install requests`,
    setup: [
      'from flask import Flask',
      'import pingbeat_sdk as pingbeat',
      '',
      'pingbeat.init(',
      '    api_key="pb_your_api_key_here",',
      '    ingest_url="https://api.pingbeat.in/api/apm/ingest/",',
      ')',
      '',
      'app = Flask(__name__)',
      'pingbeat.pingbeat_flask_init(app)',
    ].join('\n'),
  },
  express: {
    label: 'Express',
    install: `curl -O ${sdkJsUrl}`,
    setup: [
      'const express = require("express");',
      '// Resolves the pingbeat_sdk.js you downloaded next to this file.',
      'const pingbeat = require("./pingbeat_sdk");',
      '',
      'pingbeat.init({',
      '  apiKey: "pb_your_api_key_here",',
      '  ingestUrl: "https://api.pingbeat.in/api/apm/ingest/",',
      '});',
      '',
      'const app = express();',
      'app.use(pingbeat.expressMiddleware());',
    ].join('\n'),
  },
}

const envBlock = [
  '# Both SDKs read these when the matching init() argument is omitted,',
  '# so a bare init() is enough if the environment is set.',
  'PINGBEAT_APM_API_KEY=pb_your_api_key_here',
  `PINGBEAT_APM_INGEST_URL=${ingestUrl}`,
  'PINGBEAT_APM_TIMEOUT_SECONDS=5',
].join('\n')

const payloadBlock = [
  '{',
  '  "metrics": [',
  '    {',
  '      "endpoint": "/api/orders",',
  '      "method": "GET",',
  '      "status_code": 200,',
  '      "response_time_ms": 42.5,',
  '      "timestamp": "2026-06-01T12:00:00.000Z",',
  '      "error_message": ""',
  '    }',
  '  ]',
  '}',
].join('\n')

const rateLimitBlock = [
  'X-RateLimit-Limit: 60',
  'X-RateLimit-Remaining: 59',
  'X-RateLimit-Window: 60',
].join('\n')

const skipBlock = [
  '# Pass the excluded_paths parameter to init() to ignore noisy requests',
  'pingbeat.init(',
  '    api_key="pb_xxx",',
  '    ingest_url="...",',
  '    excluded_paths=("/health", "/readyz", "/static", "/favicon.ico")',
  ')',
].join('\n')

const swaggerImportBlock = [
  'Open https://editor.swagger.io/',
  'Paste the OpenAPI JSON from this page.',
  'Use Authorize when trying endpoints:',
  '  ApiKeyAuth: pb_your_api_key_here',
  '  BearerAuth: JWT access token',
].join('\n')

const apiEndpointRows = [
  ['POST', '/api/apm/ingest/', 'X-API-Key', 'Send SDK metric batches.'],
  ['GET', '/api/apm/applications/', 'Bearer JWT', 'List APM applications.'],
  ['POST', '/api/apm/applications/', 'Bearer JWT', 'Create an APM application and API key.'],
  ['GET', '/api/apm/applications/{id}/', 'Bearer JWT', 'Read one APM application.'],
  ['DELETE', '/api/apm/applications/{id}/', 'Bearer JWT', 'Delete an APM application.'],
  ['POST', '/api/apm/applications/{id}/rotate-key/', 'Bearer JWT', 'Rotate an application API key.'],
  ['GET', '/api/apm/analytics/', 'Bearer JWT', 'Fetch dashboard summary metrics.'],
  ['GET', '/api/apm/endpoints/', 'Bearer JWT', 'Fetch endpoint-level metrics.'],
  ['GET', '/api/apm/traffic/', 'Bearer JWT', 'Fetch traffic and latency time series.'],
  ['GET', '/api/apm/errors/', 'Bearer JWT', 'Fetch error breakdowns.'],
]

const apmQueryParameters = [
  {
    name: 'hours',
    in: 'query',
    required: false,
    schema: { type: 'integer', minimum: 1, maximum: 720, default: 24 },
    description: 'Time range in hours. Values above 720 are capped by the API.',
  },
  {
    name: 'application_id',
    in: 'query',
    required: false,
    schema: { type: 'integer' },
    description: 'Filter results to one APM application.',
  },
]

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'PingBEAT APM API',
    version: '1.0.0',
    description: 'OpenAPI definition for PingBEAT APM ingestion and dashboard endpoints.',
  },
  servers: [
    {
      url: 'https://api.pingbeat.in/api',
      description: 'Production API',
    },
  ],
  tags: [
    { name: 'APM Ingest', description: 'SDK metric ingestion' },
    { name: 'APM Applications', description: 'Application API key management' },
    { name: 'APM Analytics', description: 'Dashboard analytics data' },
  ],
  paths: {
    '/apm/ingest/': {
      post: {
        tags: ['APM Ingest'],
        summary: 'Ingest APM metrics',
        description: 'Accepts up to 1000 request metrics per request. Authenticate with the X-API-Key header or the api_key request field.',
        security: [{ ApiKeyAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { '$ref': '#/components/schemas/ApmIngestRequest' },
              example: {
                metrics: [
                  {
                    endpoint: '/api/orders',
                    method: 'GET',
                    status_code: 200,
                    response_time_ms: 42.5,
                    timestamp: '2026-06-01T12:00:00.000Z',
                    error_message: '',
                  },
                ],
              },
            },
          },
        },
        responses: {
          202: {
            description: 'Metrics accepted for processing.',
            headers: {
              'X-RateLimit-Limit': { schema: { type: 'integer' } },
              'X-RateLimit-Remaining': { schema: { type: 'integer' } },
              'X-RateLimit-Window': { schema: { type: 'integer' } },
            },
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/ApmIngestAccepted' },
                example: {
                  status: 'accepted',
                  application_id: 1,
                  queued_metrics: 1,
                },
              },
            },
          },
          400: { '$ref': '#/components/responses/BadRequest' },
          401: { '$ref': '#/components/responses/Unauthorized' },
          429: { '$ref': '#/components/responses/RateLimited' },
        },
      },
    },
    '/apm/applications/': {
      get: {
        tags: ['APM Applications'],
        summary: 'List APM applications',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Applications owned by the authenticated user.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { '$ref': '#/components/schemas/Application' },
                },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['APM Applications'],
        summary: 'Create an APM application',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { '$ref': '#/components/schemas/ApplicationCreate' },
              example: { name: 'Orders API', environment: 'production' },
            },
          },
        },
        responses: {
          201: {
            description: 'Application created.',
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/Application' },
              },
            },
          },
          400: { '$ref': '#/components/responses/BadRequest' },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
    },
    '/apm/applications/{id}/': {
      get: {
        tags: ['APM Applications'],
        summary: 'Get an APM application',
        security: [{ BearerAuth: [] }],
        parameters: [{ '$ref': '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Application details.',
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/Application' },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
          404: { '$ref': '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['APM Applications'],
        summary: 'Delete an APM application',
        security: [{ BearerAuth: [] }],
        parameters: [{ '$ref': '#/components/parameters/IdPath' }],
        responses: {
          204: { description: 'Application deleted.' },
          401: { '$ref': '#/components/responses/Unauthorized' },
          404: { '$ref': '#/components/responses/NotFound' },
        },
      },
    },
    '/apm/applications/{id}/rotate-key/': {
      post: {
        tags: ['APM Applications'],
        summary: 'Rotate an APM API key',
        security: [{ BearerAuth: [] }],
        parameters: [{ '$ref': '#/components/parameters/IdPath' }],
        responses: {
          200: {
            description: 'Application with a new api_key value.',
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/Application' },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
          404: { '$ref': '#/components/responses/NotFound' },
        },
      },
    },
    '/apm/analytics/': {
      get: {
        tags: ['APM Analytics'],
        summary: 'Get APM dashboard summary',
        security: [{ BearerAuth: [] }],
        parameters: apmQueryParameters,
        responses: {
          200: {
            description: 'Dashboard summary metrics.',
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/ApmAnalytics' },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
    },
    '/apm/endpoints/': {
      get: {
        tags: ['APM Analytics'],
        summary: 'Get endpoint metrics',
        security: [{ BearerAuth: [] }],
        parameters: apmQueryParameters,
        responses: {
          200: {
            description: 'Top endpoint metrics.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { '$ref': '#/components/schemas/ApmEndpoint' },
                },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
    },
    '/apm/traffic/': {
      get: {
        tags: ['APM Analytics'],
        summary: 'Get traffic time series',
        security: [{ BearerAuth: [] }],
        parameters: apmQueryParameters,
        responses: {
          200: {
            description: 'Minute-bucket traffic and latency points.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { '$ref': '#/components/schemas/ApmTrafficPoint' },
                },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
    },
    '/apm/errors/': {
      get: {
        tags: ['APM Analytics'],
        summary: 'Get APM error breakdowns',
        security: [{ BearerAuth: [] }],
        parameters: apmQueryParameters,
        responses: {
          200: {
            description: 'Error totals, groups, and recent errors.',
            content: {
              'application/json': {
                schema: { '$ref': '#/components/schemas/ApmErrors' },
              },
            },
          },
          401: { '$ref': '#/components/responses/Unauthorized' },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
      },
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    parameters: {
      IdPath: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'integer' },
      },
    },
    responses: {
      BadRequest: {
        description: 'Validation error.',
        content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } },
      },
      Unauthorized: {
        description: 'Missing or invalid credentials.',
        content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } },
      },
      NotFound: {
        description: 'Resource not found.',
        content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } },
      },
      RateLimited: {
        description: 'Rate limit exceeded.',
        content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } },
      },
    },
    schemas: {
      ApplicationCreate: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', maxLength: 255 },
          environment: { type: 'string', maxLength: 100, default: 'production' },
        },
      },
      Application: {
        allOf: [
          { '$ref': '#/components/schemas/ApplicationCreate' },
          {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              api_key: { type: 'string', example: 'pb_your_api_key_here' },
              created_at: { type: 'string', format: 'date-time' },
              metrics_count: { type: 'integer' },
            },
          },
        ],
      },
      ApmIngestMetric: {
        type: 'object',
        required: ['endpoint', 'method', 'status_code', 'response_time_ms', 'timestamp'],
        properties: {
          endpoint: { type: 'string', maxLength: 512, example: '/api/orders' },
          method: { type: 'string', maxLength: 10, example: 'GET' },
          status_code: { type: 'integer', minimum: 100, maximum: 599, example: 200 },
          response_time_ms: { type: 'number', minimum: 0, example: 42.5 },
          timestamp: { type: 'string', format: 'date-time' },
          error_message: { type: 'string', nullable: true, maxLength: 2000 },
        },
      },
      ApmIngestRequest: {
        type: 'object',
        required: ['metrics'],
        properties: {
          api_key: { type: 'string', description: 'Optional when X-API-Key header is present.' },
          metrics: {
            type: 'array',
            minItems: 1,
            maxItems: 1000,
            items: { '$ref': '#/components/schemas/ApmIngestMetric' },
          },
        },
      },
      ApmIngestAccepted: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'accepted' },
          application_id: { type: 'integer' },
          queued_metrics: { type: 'integer' },
        },
      },
      ApmAnalytics: {
        type: 'object',
        properties: {
          total_requests: { type: 'integer' },
          average_response_time: { type: 'number' },
          error_rate: { type: 'number' },
          active_applications: { type: 'integer' },
          p95_latency: { type: 'number' },
          p99_latency: { type: 'number' },
          apdex_score: { type: 'number', nullable: true },
          apdex_threshold_ms: { type: 'integer' },
        },
      },
      ApmEndpoint: {
        type: 'object',
        properties: {
          endpoint: { type: 'string' },
          requests_count: { type: 'integer' },
          avg_response_time: { type: 'number' },
          p95_latency: { type: 'number' },
          p99_latency: { type: 'number' },
          error_rate: { type: 'number' },
        },
      },
      ApmTrafficPoint: {
        type: 'object',
        properties: {
          timestamp: { type: 'string', format: 'date-time' },
          requests_count: { type: 'integer' },
          avg_response_time: { type: 'number' },
          error_rate: { type: 'number' },
        },
      },
      ApmErrors: {
        type: 'object',
        properties: {
          total_errors: { type: 'integer' },
          by_status_code: { type: 'array', items: { type: 'object' } },
          top_error_endpoints: { type: 'array', items: { type: 'object' } },
          error_groups: { type: 'array', items: { type: 'object' } },
          recent_errors: { type: 'array', items: { type: 'object' } },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          detail: { type: 'string' },
        },
      },
    },
  },
}

const openApiSpecBlock = JSON.stringify(openApiSpec, null, 2)


function ApmSdkDocs() {
  const [activeExample, setActiveExample] = useState('curl')
  const [copiedKey, setCopiedKey] = useState('')
  const isAuthenticated = !!localStorage.getItem('access_token')
  const example = useMemo(() => examples[activeExample], [activeExample])

  async function copyText(key, value) {
    await navigator.clipboard.writeText(value)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 1400)
  }

  const howToSchema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "name": "How to integrate PingBEAT APM SDK",
    "description": "Step-by-step guide to instrumenting your backend applications and sending request metrics to the PingBEAT APM dashboard.",
    "step": [
      {
        "@type": "HowToStep",
        "text": "Open PingBEAT and go to APM.",
        "position": 1
      },
      {
        "@type": "HowToStep",
        "text": "Create an application for the service and environment you want to monitor.",
        "position": 2
      },
      {
        "@type": "HowToStep",
        "text": "Copy the generated API key (starts with pb_).",
        "position": 3
      },
      {
        "@type": "HowToStep",
        "text": "Download the single-file SDK into your project.",
        "position": 4
      },
      {
        "@type": "HowToStep",
        "text": "Set the environment variables in your application.",
        "position": 5
      },
      {
        "@type": "HowToStep",
        "text": "Add the middleware or request hook for your framework.",
        "position": 6
      },
      {
        "@type": "HowToStep",
        "text": "Send traffic and check APM after about two minutes.",
        "position": 7
      }
    ]
  };

  return (
    <div className="surface-light min-h-screen bg-white text-slate-900">
      <SeoHead
        title="APM SDK Integration Guide — PingBEAT"
        description="Learn how to instrument your Django, FastAPI, Flask, or Express backend applications with the PingBEAT APM SDK to collect latency, traffic volume, and error rates."
        canonical="https://pingbeat.in/apm/doc"
        jsonLd={howToSchema}
      />
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
        <div className="flex h-14 items-center justify-between gap-3 px-4 lg:px-6">
          <BrandLogo to={isAuthenticated ? '/dashboard' : '/'} id="apm-docs-logo" />
          <div className="flex shrink-0 items-center gap-2 text-sm">
            <Link to={isAuthenticated ? '/apm' : '/login'} id="apm-docs-link-signin" className="font-semibold text-slate-600 hover:text-slate-950">
              {isAuthenticated ? 'Open APM' : 'Sign in'}
            </Link>
            {!isAuthenticated && (
              <Link to="/register" id="apm-docs-btn-register" className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white">
                Register
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_minmax(320px,36vw)]">
        <aside className="hidden border-r border-slate-200 bg-slate-50 lg:block">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto px-5 py-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">APM SDK</p>
            <nav className="space-y-1">
              {navSections.map(([id, label]) => (
                <a key={id} href={`#${id}`} className="block border-l-2 border-transparent px-3 py-2 text-sm font-medium text-slate-600 hover:border-emerald-500 hover:bg-white hover:text-slate-950">
                  {label}
                </a>
              ))}
            </nav>
            <div className="mt-8 border-t border-slate-200 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Examples</p>
              <div className="mt-3 flex flex-col gap-1">
                {Object.entries(examples).map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveExample(key)}
                    className={`text-left text-sm font-semibold ${activeExample === key ? 'text-emerald-700' : 'text-slate-600 hover:text-slate-950'}`}
                  >
                    {value.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-10">
          <section id="introduction" className="scroll-mt-20 border-b border-slate-200 pb-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-600">Application Performance Monitoring</p>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">PingBEAT APM SDK Integration</h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600">
              PingBEAT APM accepts lightweight HTTP request metrics from any backend framework. Instrument your application, send metrics to the ingest API, and view traffic, latency, endpoint rankings, and error rates in the APM dashboard.
            </p>
            <blockquote className="mt-6 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-900">
              The SDK format is intentionally simple: measure request duration, capture the response status, and post a JSON payload to PingBEAT.
            </blockquote>
          </section>

          <DocSection id="quick-start" title="Quick Start">
            <OrderedList
              items={[
                'Open PingBEAT and go to APM.',
                'Create an application for the service and environment you want to monitor.',
                'Copy the generated API key. It starts with pb_.',
                'Download the single-file SDK into your project.',
                'Set the environment variables in your application.',
                'Add the middleware or request hook for your framework.',
                'Send traffic, then check APM. Metrics buffer for up to 30 seconds and are aggregated once a minute, so allow about two minutes for the first data point.',
              ]}
            />
          </DocSection>

          <DocSection id="download" title="Download the SDK">
            <p className="text-sm leading-6 text-slate-600">
              The SDK is a single file with no build step and no package to install. Drop it into your
              project next to your application code, then initialize it. Both files are plain source you
              can read before running.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={sdkPyUrl}
                download
                className="rounded bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
              >
                Download pingbeat_sdk.py
              </a>
              <a
                href={sdkJsUrl}
                download
                className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:border-slate-400"
              >
                Download pingbeat_sdk.js
              </a>
            </div>
            <h3 className="mt-7 text-base font-bold text-slate-950">Python (Django, FastAPI, Flask)</h3>
            <CodeBlock code={downloadPyBlock} />
            <h3 className="mt-6 text-base font-bold text-slate-950">Node (Express)</h3>
            <CodeBlock code={downloadJsBlock} />
            <DefinitionTable
              rows={[
                ['pingbeat_sdk.py', 'Buffers metrics in memory, flushes on a timer, and ships Django, FastAPI, and Flask integrations.'],
                ['pingbeat_sdk.js', 'Same client for Node, with an Express middleware.'],
                ['Overhead', 'One timestamp per request and a background POST every 30 seconds. Nothing in your request path waits on PingBEAT.'],
                ['On failure', 'A rejected key or unreachable ingest URL is logged as a warning. Metrics are dropped, never retried into your request path.'],
              ]}
            />
          </DocSection>

          <DocSection id="configuration" title="Configuration">
            <p className="text-sm leading-6 text-slate-600">
              Configure monitored services with environment variables. Keep API keys server-side and do not commit them to source control.
            </p>
            <DefinitionTable
              rows={[
                ['PINGBEAT_APM_API_KEY', 'Application API key generated by PingBEAT.'],
                ['PINGBEAT_APM_INGEST_URL', 'Backend ingest endpoint ending in /api/apm/ingest/.'],
                ['PINGBEAT_APM_TIMEOUT_SECONDS', 'Outbound request timeout. Keep this between 2 and 5 seconds.'],
                ['APM_INGEST_RATE_LIMIT', 'Server-side limit per API key per 60-second window. Default: 60.'],
              ]}
            />
          </DocSection>

          <DocSection id="payload" title="Payload Format">
            <p className="text-sm leading-6 text-slate-600">
              All frameworks send the same payload. PingBEAT accepts batches up to 1000 metrics per request.
            </p>
            <DefinitionTable
              rows={[
                ['api_key', 'The pb_ application key.'],
                ['endpoint', 'Path only, such as /api/orders. Avoid query strings with sensitive data.'],
                ['method', 'HTTP method, such as GET, POST, PUT, PATCH, or DELETE.'],
                ['status_code', 'Integer HTTP response status code.'],
                ['response_time_ms', 'Request duration in milliseconds.'],
                ['timestamp', 'ISO 8601 timestamp. UTC is recommended.'],
                ['error_message', 'Optional error detail for 4xx/5xx requests. Truncated to 2000 characters.'],
              ]}
            />
          </DocSection>

          <DocSection id="openapi" title="OpenAPI & Swagger">
            <p className="text-sm leading-6 text-slate-600">
              The APM API can be tested from Swagger tools with this OpenAPI 3.0 definition. The server URL is <code>https://api.pingbeat.in/api</code>, so paths below are relative to that base.
            </p>
            <ApiEndpointTable rows={apiEndpointRows} />
            <div className="mt-6 overflow-hidden rounded border border-slate-200 bg-slate-50">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-950">OpenAPI JSON</h3>
                  <p className="mt-1 text-sm text-slate-600">Copy this into Swagger Editor or load it in Swagger UI.</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('openapi-json', openApiSpecBlock)}
                  className="w-fit rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-400"
                >
                  {copiedKey === 'openapi-json' ? 'Copied' : 'Copy JSON'}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto p-4 text-xs leading-5 text-slate-800">
                <code>{openApiSpecBlock}</code>
              </pre>
            </div>
          </DocSection>

          <DocSection id="rate-limits" title="Rate Limits">
            <p className="text-sm leading-6 text-slate-600">
              The ingest API is rate-limited per API key. SDK clients should batch metrics and inspect response headers if they receive HTTP 429.
            </p>
            <DefinitionTable
              rows={[
                ['X-RateLimit-Limit', 'Maximum ingest requests allowed in the current 60-second window.'],
                ['X-RateLimit-Remaining', 'Requests remaining in the current window.'],
                ['X-RateLimit-Window', 'Rate limit window size in seconds.'],
              ]}
            />
          </DocSection>

          <DocSection id="frameworks" title="Framework Setup">
            <p className="text-sm leading-6 text-slate-600">
              <a href="#download" className="font-semibold text-emerald-700 underline">Download</a>{' '}
              the single-file SDK (<code>pingbeat_sdk.py</code> or <code>pingbeat_sdk.js</code>) into your
              project, initialize it with your API key, and configure the framework integration as shown in
              the code panel.
            </p>
            <h3 className="mt-6 text-base font-bold text-slate-950">Supported frameworks</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
              <li>Django (using <code>PingBeatDjangoMiddleware</code>)</li>
              <li>FastAPI (using <code>PingBeatFastAPIMiddleware</code>)</li>
              <li>Flask (using <code>pingbeat_flask_init</code> helper)</li>
              <li>Express (using <code>expressMiddleware()</code>)</li>
              <li>Generic HTTP ingestion / cURL</li>
            </ul>
          </DocSection>


          <DocSection id="verify" title="Verify Integration">
            <OrderedList
              items={[
                'Send a manual cURL request to the ingest URL using the cURL example.',
                'Confirm the response is {"status": "accepted"} with queued_metrics greater than zero. A status of "duplicate" means that exact payload was already accepted in the last 5 minutes - change the timestamp and retry.',
                'Trigger real traffic in your application.',
                'Wait about two minutes: the SDK buffers for up to 30 seconds and the server aggregates once a minute.',
                'Open the PingBEAT APM dashboard and select the application.',
              ]}
            />
          </DocSection>

          <DocSection id="troubleshooting" title="Troubleshooting">
            <DefinitionTable
              rows={[
                ['No data appears', 'Allow about two minutes. The SDK buffers for up to 30 seconds and metrics are aggregated into the dashboard once a minute.'],
                ['Still no data', 'Check your application log for lines starting with [pingbeat] or pingbeat:. The SDK logs a warning when a key is rejected or the ingest URL is unreachable.'],
                ['Invalid API key', 'Check that the key starts with pb_ and belongs to the selected application. Rotating a key in the dashboard invalidates the old one immediately.'],
                ['Response "duplicate"', 'An identical payload for the same application was accepted within the last 5 minutes and was treated as a retry. Real traffic always differs by timestamp.'],
                ['HTTP 429', 'You are sending more than 60 ingest requests per minute per key. Raise flush_interval or lower sample_rate - batch size is not the limit, request count is.'],
                ['Slow user responses', 'The SDK flushes on a background thread and never blocks a response. If you call capture() yourself, do not flush() inline.'],
                ['Too much noise', 'Pass excluded_paths to init() to skip health, static, admin, and polling endpoints.'],
                ['Error counts look short', 'Error and Apdex figures read raw metrics, which are retained for 7 days. Request counts and latency come from summaries, retained for 90 days. The API reports the window it actually covered in window_hours.'],
                ['Large traffic volume', 'Keep each request at or below 1000 metrics and let the SDK batch.'],
              ]}
            />
          </DocSection>
        </main>

        <aside className="border-t border-slate-800 bg-slate-950 text-slate-100 lg:col-start-2 xl:col-start-auto xl:border-l xl:border-t-0">
          <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto">
            <div className="border-b border-slate-800 px-5 py-4">
              <div className="mb-4 flex flex-wrap gap-2">
                {Object.entries(examples).map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveExample(key)}
                    className={`rounded px-2.5 py-1.5 text-xs font-bold ${activeExample === key ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  >
                    {value.label}
                  </button>
                ))}
              </div>
              <p className="text-xs uppercase tracking-wider text-slate-500">Install</p>
              <CopyableCode code={example.install} codeKey={`${activeExample}-install`} copiedKey={copiedKey} onCopy={copyText} compact />
            </div>

            <ExampleSection title="Environment" code={envBlock} codeKey="env" copiedKey={copiedKey} onCopy={copyText} />
            <ExampleSection title="Payload" code={payloadBlock} codeKey="payload" copiedKey={copiedKey} onCopy={copyText} />
            <ExampleSection title="Rate Limit Headers" code={rateLimitBlock} codeKey="rate-limits" copiedKey={copiedKey} onCopy={copyText} />
            <ExampleSection title="Swagger Import" code={swaggerImportBlock} codeKey="swagger-import" copiedKey={copiedKey} onCopy={copyText} />
            <ExampleSection title={`${example.label} Example`} code={example.setup} codeKey={`${activeExample}-setup`} copiedKey={copiedKey} onCopy={copyText} />
            <ExampleSection title="Skip Paths" code={skipBlock} codeKey="skip" copiedKey={copiedKey} onCopy={copyText} />
          </div>
        </aside>
      </div>
    </div>
  )
}

function ApiEndpointTable({ rows }) {
  return (
    <div className="mt-5 overflow-x-auto border-y border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead>
          <tr className="text-left text-xs font-bold uppercase tracking-wider text-slate-400">
            <th className="py-3 pr-4">Method</th>
            <th className="py-3 pr-4">Path</th>
            <th className="py-3 pr-4">Auth</th>
            <th className="py-3">Use</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(([method, path, auth, summary]) => (
            <tr key={`${method}-${path}`}>
              <td className="whitespace-nowrap py-3 pr-4">
                <span className="inline-flex min-w-16 justify-center rounded bg-emerald-50 px-2 py-1 font-mono text-xs font-bold text-emerald-700">
                  {method}
                </span>
              </td>
              <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs font-semibold text-slate-800">{path}</td>
              <td className="whitespace-nowrap py-3 pr-4 text-slate-600">{auth}</td>
              <td className="py-3 text-slate-600">{summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CodeBlock({ code }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-slate-100">
      <code>{code}</code>
    </pre>
  )
}

function DocSection({ id, title, children }) {
  return (
    <section id={id} className="scroll-mt-20 border-b border-slate-200 py-10">
      <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-950">{title}</h2>
      {children}
    </section>
  )
}

function OrderedList({ items }) {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-600">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  )
}

function DefinitionTable({ rows }) {
  return (
    <div className="mt-5 overflow-x-auto border-y border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <tbody className="divide-y divide-slate-100">
          {rows.map(([key, value]) => (
            <tr key={key}>
              <td className="w-56 whitespace-nowrap py-3 pr-6 font-mono text-xs font-semibold text-slate-800">{key}</td>
              <td className="py-3 text-slate-600">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ExampleSection({ title, code, codeKey, copiedKey, onCopy }) {
  return (
    <section className="border-b border-slate-800 px-5 py-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-200">{title}</h3>
        <button
          type="button"
          onClick={() => onCopy(codeKey, code)}
          className="rounded border border-slate-700 px-2 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
        >
          {copiedKey === codeKey ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto text-xs leading-5 text-slate-100">
        <code>{code}</code>
      </pre>
    </section>
  )
}

function CopyableCode({ code, codeKey, copiedKey, onCopy, compact = false }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <code className={`min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-slate-100 ${compact ? 'py-1' : 'py-2'}`}>
        {code}
      </code>
      <button
        type="button"
        onClick={() => onCopy(codeKey, code)}
        className="rounded border border-slate-700 px-2 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
      >
        {copiedKey === codeKey ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export default ApmSdkDocs
