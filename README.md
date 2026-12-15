# VediSMM SDK for TypeScript and JavaScript

Official, dependency-free TypeScript/JavaScript client for the user-facing
[VediSMM API v1](https://vedismm.ru/docs/api). It covers all 112 public user
operations. Administrative endpoints are intentionally absent.

> `0.6.x` is the pre-1.0 compatibility line. The source and Git tag are public;
> npm registry publication will follow after the first external integration.

[Русская версия](README.ru.md) · [Complete guide](docs/en/guide.md) ·
[OpenAPI contract](https://github.com/VediSMM/api-contract)

## Install

Until the npm release is enabled, install the immutable Git tag directly:

```bash
npm install github:VediSMM/sdk-typescript#v0.6.0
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

Contract version: `1.9.0` · operation count: `112` · contract SHA-256:
`a55c63465d4fbaa18432c188ee9d64e99e82217df4e209b05216a00f736afb85`.

MIT licensed. Security reports: [SECURITY.md](SECURITY.md).

## Photo layout for VK community posts

For a regular VK community post with 2–10 photos and no other media, send `vk_photo_layout` alongside `media_ids`. Use `"grid"` for a grid or `"carousel"` for the default carousel. Omit the field on PATCH to keep the saved choice. This setting has no effect on stories, personal pages or other networks.

## Photos in a VK first comment

Upload JPEG or PNG images with the media upload operation. Pass up to ten media IDs in `first_comment_media_ids` in the JSON body for creating or updating a draft. Use `media_ids` for the post body. Select at least one VK wall destination with native photo upload available and optionally set `first_comment`. VK may process photos during upload. Other eligible destinations receive the text comment. For an update, an empty list clears the images and omission preserves them.

To retain original bytes and metadata in VediSMM storage, set the text multipart field `preserve_original` to `true`.

Append the field with `form.append("preserve_original", "true")` in the same `FormData` as the file.

## Agency clients

The agency service exposes `listAgencyClients`, `inviteAgencyClient` and `revokeAgencyClient` using `agency:read` / `agency:write`. Clients confirm invitations in the web dashboard.
