"use strict";

const DEFAULT_INGEST_URL = "https://api.pingbeat.in/api/apm/ingest/";

class PingBeatClient {
  constructor(opts = {}) {
    // Fall back to the environment so the documented env-var-only setup
    // (PINGBEAT_APM_API_KEY / PINGBEAT_APM_INGEST_URL) works with a bare
    // init() call, and so a missing ingestUrl no longer throws on startup.
    this.apiKey = opts.apiKey || process.env.PINGBEAT_APM_API_KEY || "";
    const ingestUrl =
      opts.ingestUrl || process.env.PINGBEAT_APM_INGEST_URL || DEFAULT_INGEST_URL;
    this.ingestUrl = ingestUrl.replace(/\/+$/, "") + "/";
    this.flushInterval = opts.flushInterval ?? 30000;
    this.maxBatchSize = opts.maxBatchSize ?? 500;
    this.timeout =
      opts.timeout ??
      (process.env.PINGBEAT_APM_TIMEOUT_SECONDS
        ? Number(process.env.PINGBEAT_APM_TIMEOUT_SECONDS) * 1000
        : 5000);
    this.sampleRate = Math.max(0, Math.min(1, opts.sampleRate ?? 1.0));
    this.excludedPaths = opts.excludedPaths ?? [
      "/health",
      "/readyz",
      "/favicon.ico",
    ];
    this.debug = opts.debug ?? false;

    this._buffer = [];
    this._timer = null;
    this._started = false;
  }

  start() {
    if (this._started) return;
    this._started = true;
    this._scheduleFlush();

    const onExit = () => {
      this._flushSync();
    };
    process.once("beforeExit", onExit);
    process.once("SIGINT", () => { onExit(); process.exit(0); });
    process.once("SIGTERM", () => { onExit(); process.exit(0); });
  }

  shutdown() {
    if (this._timer) clearTimeout(this._timer);
    this._flushSync();
    this._started = false;
  }

  capture({ endpoint, method, statusCode, responseTimeMs, timestamp, errorMessage }) {
    if (!this.apiKey) return;

    if (this.sampleRate < 1.0 && Math.random() > this.sampleRate) return;

    const metric = {
      endpoint,
      method: (method || "GET").toUpperCase(),
      status_code: Number(statusCode),
      response_time_ms: Math.round(responseTimeMs * 100) / 100,
      timestamp: timestamp || new Date().toISOString(),
    };
    if (errorMessage) {
      metric.error_message = String(errorMessage).slice(0, 2000);
    }
    this._buffer.push(metric);

    if (this._buffer.length >= this.maxBatchSize) {
      this.flush();
    }
  }

  isExcluded(path) {
    return this.excludedPaths.some((p) => path.startsWith(p));
  }

  async flush() {
    if (this._buffer.length === 0) return;
    const batch = this._buffer.splice(0);

    if (this.debug) {
      console.log(`[pingbeat] flushing ${batch.length} metrics`);
    }

    await this._send(batch);
  }

  _flushSync() {
    if (this._buffer.length === 0) return;
    const batch = this._buffer.splice(0);

    if (this.debug) {
      console.log(`[pingbeat] shutdown flush ${batch.length} metrics`);
    }

    this._send(batch).catch(() => {});
  }

  async _send(metrics) {
    const body = JSON.stringify({
      api_key: this.apiKey,
      metrics,
    });

    try {
      if (typeof globalThis.fetch === "function") {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        let res;
        try {
          res = await fetch(this.ingestUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              // Matches the documented ApiKeyAuth scheme and keeps the key
              // out of proxy body logs.
              "X-API-Key": this.apiKey,
            },
            body,
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeoutId);
        }
        this._reportResponse(res, metrics.length);
      } else {
        await this._sendHttp(body);
      }

      if (this.debug) {
        console.log("[pingbeat] flush succeeded");
      }
    } catch (err) {
      // A rejected key or an unreachable ingest URL used to fail silently
      // unless debug was on, which is a large part of why "no data in the
      // dashboard" was so hard to diagnose. Always say something.
      console.warn("[pingbeat] flush to " + this.ingestUrl + " failed: " + err.message);
    }
  }

  _reportResponse(res, count) {
    if (!res || res.ok) return;
    if (res.status === 429) {
      const window = res.headers.get("X-RateLimit-Window") || "60";
      console.warn(
        "[pingbeat] ingest rate limit hit, " + count + " metrics dropped " +
          "(window " + window + "s) - raise flushInterval or lower sampleRate"
      );
      return;
    }
    console.warn(
      "[pingbeat] ingest rejected " + count + " metrics with HTTP " + res.status
    );
  }

  _sendHttp(body) {
    return new Promise((resolve, reject) => {
      const url = new URL(this.ingestUrl);
      const lib = url.protocol === "https:" ? require("https") : require("http");

      const req = lib.request(
        {
          hostname: url.hostname,
          port: url.port,
          path: url.pathname + url.search,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": this.apiKey,
            "Content-Length": Buffer.byteLength(body),
          },
          timeout: this.timeout,
        },
        (res) => {
          res.resume();
          if (res.statusCode >= 400) {
            console.warn(
              "[pingbeat] ingest rejected metrics with HTTP " + res.statusCode
            );
          }
          resolve();
        }
      );

      req.on("error", reject);
      req.on("timeout", () => { req.destroy(); reject(new Error("timeout")); });
      req.write(body);
      req.end();
    });
  }

  _scheduleFlush() {
    this._timer = setTimeout(() => {
      this.flush().finally(() => {
        if (this._started) this._scheduleFlush();
      });
    }, this.flushInterval);

    if (this._timer.unref) this._timer.unref();
  }
}

let _client = null;

function init(opts = {}) {
  _client = new PingBeatClient(opts);
  if (!_client.apiKey) {
    console.warn(
      "[pingbeat] no apiKey given to init() and PINGBEAT_APM_API_KEY is unset " +
        "- metrics will not be sent"
    );
  }
  _client.start();
  return _client;
}

function getClient() {
  return _client;
}

function capture(metric) {
  if (_client) _client.capture(metric);
}

async function flush() {
  if (_client) await _client.flush();
}

function shutdown() {
  if (_client) _client.shutdown();
}

function expressMiddleware() {
  return function pingbeatMiddleware(req, res, next) {
    const client = getClient();
    if (!client) return next();

    // Match exclusions against the same value that gets reported, minus the
    // query string: this previously tested originalUrl while capturing
    // req.path, so a configured skip could miss.
    const path = req.path || (req.originalUrl || req.url || "/").split("?")[0];
    if (client.isExcluded(path)) return next();

    const start = process.hrtime.bigint();
    let recorded = false;

    const record = () => {
      if (recorded) return;
      recorded = true;
      const elapsed = Number(process.hrtime.bigint() - start) / 1_000_000;

      client.capture({
        endpoint: req.route ? req.route.path : path,
        method: req.method,
        statusCode: res.statusCode,
        responseTimeMs: elapsed,
      });
    };

    res.on("finish", record);
    // "finish" never fires when the client disconnects mid-response, so those
    // requests were invisible. "close" always fires; the guard above keeps a
    // normal response from being counted twice.
    res.on("close", record);

    next();
  };
}

module.exports = {
  PingBeatClient,
  init,
  getClient,
  capture,
  flush,
  shutdown,
  expressMiddleware,
};
