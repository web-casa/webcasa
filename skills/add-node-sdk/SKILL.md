---
name: add-node-sdk
description: |
  Integrate the Web.Casa Node.js SDKs for server-side platform access, KV storage, and Blob storage. Use when the user wants to: (1) Call the Web.Casa platform API from Node.js (deployments, projects, analytics, etc.), (2) Use compatible KV (key-value) storage, (3) Use compatible Blob storage for files, (4) Server-side integration with a Web.Casa project, (5) Backend access to Web.Casa resources. Triggers: "webcasa node sdk", "webcasa kv", "webcasa blob", "backend integration", "node.js webcasa", "@webcasa/node-sdk".
---

# Add Node.js SDKs

Integrate Web.Casa platform features in Node.js / TypeScript apps.

> **Note (Web.Casa 2.0 compatibility):** This guide applies to compatible `@webcasa/*` Node SDK scenarios. Keep exported TypeScript symbols (`TempsClient`, `KV`, `BlobClient`, `TEMPS_*` env vars) unchanged in code blocks so existing SDK packages compile cleanly; for managed Redis or S3-compatible services in Web.Casa 2.0, prefer native connection env vars (`REDIS_URL`, `S3_ENDPOINT`) where appropriate.

> **Verified against the real published packages.** A prior version of this skill referenced `@webcasa/node` (which does not exist), `new Temps({ apiKey, projectId })`, `temps.track()`, `new KV({ apiKey, namespace })`, `kv.has()`, `blob.get()`, `blob.getSignedUrl()`, `TempsError` — **none of those exist**. Confirm any API before changing it:
> ```bash
> npm pack @webcasa/node-sdk@latest @webcasa/kv@latest @webcasa/blob@latest
> for t in temps-sdk-*-*.tgz; do tar -xzf "$t"; echo "== $t =="; cat package/dist/index.d.ts | head -60; rm -rf package; done
> ```

## The three real packages

| Package | Purpose |
|---|---|
| `@webcasa/node-sdk` | Full platform API client (generated) + Sentry-style server error tracking |
| `@webcasa/kv` | Vercel-KV-style key/value store |
| `@webcasa/blob` | Vercel-Blob-style file store |

> There is **no** `@webcasa/node`. The platform client package is `@webcasa/node-sdk`.

```bash
npm install @webcasa/node-sdk   # platform API + error tracking
npm install @webcasa/kv         # optional: KV storage
npm install @webcasa/blob       # optional: blob storage
```

## Platform API client — `@webcasa/node-sdk`

`TempsClient` is a generated client (hey-api) over the Web.Casa OpenAPI surface. Construct it with a `baseUrl` and `apiKey`, then call resource sub-namespaces.

```typescript
import { TempsClient } from '@webcasa/node-sdk';

const temps = new TempsClient({
  baseUrl: (process.env.WEBCASA_API_URL ?? process.env.TEMPS_API_URL)!, // e.g. https://console.example.com/api
  apiKey: process.env.TEMPS_API_KEY,     // create under Settings → API Keys
});

// Resource namespaces (each maps to OpenAPI operations):
// temps.projects, temps.deployments, temps.analytics, temps.sessionReplay,
// temps.domains, temps.dns, temps.backups, temps.crons, temps.email,
// temps.externalServices, temps.files, temps.funnels, temps.git, temps.monitoring,
// temps.notifications, temps.performance, temps.platform, temps.proxyLogs,
// temps.repositories, temps.settings, temps.users, temps.apiKeys, temps.auditLogs, …

const projects = await temps.projects /* .list(...) etc. */;
```

> ⚠️ The config is `{ baseUrl, apiKey }` (Vercel-style `baseUrl`), **not** `{ apiKey, projectId }`. There is **no** top-level `temps.track()` / `temps.identify()` — analytics live under `temps.analytics.*`. Use editor autocomplete on the namespace, or read `package/dist/index.d.ts` and `client/sdk.gen.d.ts` for exact method names and argument shapes (they're generated and may evolve).

Each call resolves to `{ data, error, request, response }` (hey-api result shape) — check `error` before using `data`.

## Server-side error tracking — `@webcasa/node-sdk`

The node SDK re-exports a **Sentry-compatible** error-tracking API as the `ErrorTracking` namespace. It is DSN-based and mirrors `@sentry/node`.

```typescript
import { ErrorTracking } from '@webcasa/node-sdk';

ErrorTracking.init({
  dsn: process.env.SENTRY_DSN!,            // Sentry-compatible DSN
  environment: process.env.NODE_ENV,
  release: process.env.GIT_SHA,
  tracesSampleRate: 1.0,
});

try {
  doRiskyThing();
} catch (err) {
  ErrorTracking.captureException(err);
}

ErrorTracking.captureMessage('Something notable happened', 'warning');
ErrorTracking.setUser({ id: 'user_123', email: 'user@example.com' });
ErrorTracking.addBreadcrumb({ category: 'auth', message: 'logged in', level: 'info' });
const tx = ErrorTracking.startTransaction({ name: 'checkout', op: 'http.server' });
// … tx.startChild(...), tx.finish()
```

> For **most** error-tracking work, prefer the dedicated `add-error-tracking` skill: official `@sentry/node` pointed at a Sentry-compatible DSN is the standard path. Use `ErrorTracking` from `@webcasa/node-sdk` only when you specifically want the bundled implementation (no extra dependency).

## KV storage — `@webcasa/kv`

Vercel-KV-style API. Use the default `kv` instance (env-configured) or construct a `KV`/`createClient`.

```typescript
import { kv } from '@webcasa/kv';
// or: import { KV, createClient } from '@webcasa/kv';

// Default instance reads TEMPS_API_URL, TEMPS_TOKEN, TEMPS_PROJECT_ID from env.
await kv.set('user:123', { name: 'John' });
await kv.set('session:abc', { userId: '123' }, { ex: 3600 });  // expire in 3600s
const user = await kv.get<{ name: string }>('user:123');        // typed get; null if missing
await kv.incr('counter');
await kv.expire('user:123', 600);
const ttl = await kv.ttl('user:123');                            // seconds; -2 missing, -1 no-expiry
const removed = await kv.del('user:123', 'session:abc');         // count deleted
const matches = await kv.keys('user:*');                         // pattern match
```

Explicit client (when you don't want env-based config):

```typescript
import { KV } from '@webcasa/kv';

const store = new KV({
  apiUrl: process.env.TEMPS_API_URL,
  token: process.env.TEMPS_TOKEN,    // API key or deployment token
  projectId: 42,                     // number; required with API keys, inferred from deployment tokens
});
```

`SetOptions` (Redis-style): `{ ex?: number /* sec */, px?: number /* ms */, nx?: boolean, xx?: boolean }`.

> ⚠️ The config field is `token` (API key **or** deployment token) + `projectId: number`, **not** `apiKey`/`namespace`. There is **no** `kv.has()`, `kv.list({prefix})`, `getWithMetadata`, or a `{ ttl }` set option — use `{ ex }` / `{ px }`. KV errors throw `KVError`.

## Blob storage — `@webcasa/blob`

Vercel-Blob-style API. Use the default `blob` instance or construct `BlobClient`/`createClient`.

```typescript
import { blob } from '@webcasa/blob';
// or: import { BlobClient, createClient } from '@webcasa/blob';

// Upload (returns BlobInfo: { url, pathname, contentType, size, ... })
const info = await blob.put('avatars/user-123.png', imageBuffer, {
  contentType: 'image/png',
  addRandomSuffix: false,   // default false — keeps the exact pathname
});

// Download (returns a fetch Response — stream or buffer it yourself)
const res = await blob.download(info.url);
const bytes = Buffer.from(await res.arrayBuffer());

// Metadata
const meta = await blob.head(info.url);

// List with pagination
const { blobs, cursor, hasMore } = await blob.list({ prefix: 'avatars/', limit: 100 });

// Copy and delete
await blob.copy(info.url, 'avatars/backup.png');
await blob.del(info.url);            // also accepts string[] of urls/pathnames
```

Explicit client:

```typescript
import { BlobClient } from '@webcasa/blob';

const store = new BlobClient({
  apiUrl: process.env.TEMPS_API_URL,
  token: process.env.TEMPS_TOKEN,
  projectId: 42,
});
```

`PutOptions`: `{ contentType?, addRandomSuffix? (default false) }`.

> ⚠️ Methods are `put / del / head / list / download / copy`. There is **no** `blob.get()`, `blob.getStream()`, `blob.getSignedUrl()`, or `blob.createUploadUrl()` — to read content, call `download(url)` and consume the `Response`. Blob errors throw `BlobError`.

## Environment Variables

| Variable | Used by | Notes |
|---|---|---|
| `WEBCASA_API_URL` / `TEMPS_API_URL` | node-sdk (`baseUrl`), kv, blob | Base URL of the Web.Casa API, e.g. `https://console.example.com/api` |
| `TEMPS_API_KEY` | node-sdk `TempsClient` | Create under **Settings → API Keys** |
| `TEMPS_TOKEN` | kv, blob | API key **or** deployment token |
| `TEMPS_PROJECT_ID` | kv, blob | Numeric project id; required with API keys, inferred from deployment tokens |
| `SENTRY_DSN` | node-sdk `ErrorTracking` | Sentry-compatible DSN |

On Web.Casa deployments these may be injected automatically when you link a service to the project — check the project's environment variables before hardcoding.

## Best Practices

1. **Never hardcode keys/tokens** — read from environment variables.
2. **Check `error` on `TempsClient` calls** before using `data` (hey-api result shape).
3. **Catch `KVError` / `BlobError`** around storage calls.
4. **Initialize `ErrorTracking.init()` once** at startup, before code that can throw.
5. **Confirm method names from the generated `.d.ts`** — the platform client surface is generated from OpenAPI and evolves with the API.
