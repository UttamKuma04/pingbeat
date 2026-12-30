// What the setup guide shows: code to copy, and the request-timing API itself.
export const INGEST_URL = 'https://api.pingbeat.in/api/apm/ingest/'
export const SDK_PY_URL = 'https://www.pingbeat.in/sdk/pingbeat_sdk.py'
export const SDK_JS_URL = 'https://www.pingbeat.in/sdk/pingbeat_sdk.js'

// Old timestamps fall outside the dashboard's range, so a copied example has to
// carry a recent one or it would seem not to work.
const SAMPLE_TIME = new Date().toISOString()

export const examples = {
  curl: {
    label: 'By hand',
    install: '',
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
      `        "timestamp": "${SAMPLE_TIME}"`,
      '      }',
      '    ]',
      "  }'",
    ].join('\n'),
  },
  django: {
    label: 'Django',
    install: `curl -O ${SDK_PY_URL} && pip install requests`,
    setup: [
      '# 1. Initialize the SDK (e.g., in settings.py or wsgi.py)',
      '#    pingbeat_sdk.py must sit on your Python path.',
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
    install: `curl -O ${SDK_PY_URL} && pip install requests`,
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
    install: `curl -O ${SDK_PY_URL} && pip install requests`,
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
    install: `curl -O ${SDK_JS_URL}`,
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

export const endpoints = [
  ['POST', '/api/apm/ingest/', 'App key', 'Send timings.'],
  ['GET', '/api/apm/applications/', 'Access token', 'List your apps.'],
  ['POST', '/api/apm/applications/', 'Access token', 'Add an app and get its key.'],
  ['GET', '/api/apm/applications/{id}/', 'Access token', 'Read one app.'],
  ['DELETE', '/api/apm/applications/{id}/', 'Access token', 'Delete an app.'],
  ['POST', '/api/apm/applications/{id}/rotate-key/', 'Access token', 'Replace an app’s key.'],
  ['GET', '/api/apm/analytics/', 'Access token', 'Overall numbers.'],
  ['GET', '/api/apm/endpoints/', 'Access token', 'Numbers for each address in your app.'],
  ['GET', '/api/apm/traffic/', 'Access token', 'Requests and speed over time.'],
  ['GET', '/api/apm/errors/', 'Access token', 'What failed, and how.'],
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

export const openApiSpec = {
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
                    timestamp: SAMPLE_TIME,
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

export const envBlock = [
  '# Both SDKs read these when the matching init() argument is omitted,',
  '# so a bare init() is enough if the environment is set.',
  'PINGBEAT_APM_API_KEY=pb_your_api_key_here',
  `PINGBEAT_APM_INGEST_URL=${INGEST_URL}`,
  'PINGBEAT_APM_TIMEOUT_SECONDS=5',
].join('\n')

export const payloadBlock = [
  '{',
  '  "metrics": [',
  '    {',
  '      "endpoint": "/api/orders",',
  '      "method": "GET",',
  '      "status_code": 200,',
  '      "response_time_ms": 42.5,',
  `      "timestamp": "${SAMPLE_TIME}",`,
  '      "error_message": ""',
  '    }',
  '  ]',
  '}',
].join('\n')

export const skipBlock = [
  '# Pass the excluded_paths parameter to init() to ignore noisy requests',
  'pingbeat.init(',
  '    api_key="pb_xxx",',
  '    ingest_url="...",',
  '    excluded_paths=("/health", "/readyz", "/static", "/favicon.ico")',
  ')',
].join('\n')
