# VediSMM SDK for TypeScript and JavaScript

Official, dependency-free TypeScript/JavaScript client for the user-facing
[VediSMM API v1](https://vedismm.ru/docs/api). It covers all 108 public user
operations. Administrative endpoints are intentionally absent.

> `0.1.x` is the pre-1.0 compatibility line. The source and Git tag are public;
> npm registry publication will follow after the first external integration.

[Русская версия](README.ru.md) · [Complete guide](docs/en/guide.md) ·
[OpenAPI contract](https://github.com/VediSMM/api-contract)

## Install

Until the npm release is enabled, install the immutable Git tag directly:

```bash
npm install github:VediSMM/sdk-typescript#v0.4.0
```

Node.js 20+ is supported. Modern browsers can use the ESM build and their
standard `fetch` implementation.

## Quick start

```ts
import { VediSMM, type ApiEnvelope } from "@vedismm/sdk";

interface Profile { id: number; email: string }

const sdk = new VediSMM({ accessToken: process.env.VEDISMM_TOKEN });
const response = await sdk.profile.getMe<ApiEnvelope<Profile>>();
console.log(response.data.data.id, response.requestId);
```

The client exposes domain services (`auth`, `profile`, `accounts`, `groups`,
`media`, `posts`, `jobs`, `analytics`, `trackingLinks`, `trackingAnalytics`,
`webhooks`, and the remaining API domains). Existing OpenAPI operations remain
available as named camelCase methods; tracking uses a stricter task-oriented
surface. The low-level `sdk.call(operationId, options)` boundary remains
available and infers tracking response types.

```ts
const created = await sdk.trackingLinks.create(
  { destination_url: "https://example.com/article" },
  { idempotencyKey: createIdempotencyKey() },
);

const summary = await sdk.trackingAnalytics.summary({
  from: "2026-08-01",
  to: "2026-08-13",
});
console.log(created.data.data.short_url, summary.data.data.human_clicks);
```

Tracking destinations are immutable: disable or archive an existing link, and
create a new link for another destination. Post tracking is opt-in through
`options.tracking`; both `shorten_links` and `add_source` default to `false`.

## Safety defaults

- production base URL is HTTPS and redirects are never followed with credentials;
- public operations do not resolve or send a configured token;
- retries are bounded and limited to idempotent methods or a stable
  `Idempotency-Key`;
- Problem Details, rate limits, precondition failures, timeouts, cancellation,
  decoding failures, and network failures have distinct error types;
- secrets are recursively redacted from diagnostics;
- uploads accept `FormData`, downloads remain streaming, and webhook signatures
  are verified against the exact raw bytes.

Run the checked read-only example from [examples/quickstart.ts](examples/quickstart.ts).
See the [complete English guide](docs/en/guide.md) for pagination, jobs, ETags,
idempotency, media, webhooks, and custom transports.

## Development

```bash
npm ci
npm run verify
```

Contract version: `1.6.0` · operation count: `108` · contract SHA-256:
`3417870e24504ebb954be9b4b79d60502cb06a23be85e564def468a4cb91601f`.

MIT licensed. Security reports: [SECURITY.md](SECURITY.md).

## Original files in a VK first comment

Upload owned JPEG or PNG files with the media upload operation. Set the text multipart field `preserve_original` to `true` to retain the original bytes and metadata. Pass up to ten media IDs in `first_comment_media_ids` in the JSON body for creating or updating a draft. These files are separate from `media_ids` for the body of the post. Select a VK wall destination and optionally set `first_comment`. For an update, an empty list clears the files and omission preserves them.

Append the field with `form.append("preserve_original", "true")` in the same `FormData` as the file.
