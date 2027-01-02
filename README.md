# VediSMM SDK for TypeScript and JavaScript

Official, dependency-free TypeScript/JavaScript client for the user-facing
[VediSMM API v1](https://vedismm.ru/docs/api). It covers all 119 public user
operations. Administrative endpoints are intentionally absent.

> `0.9.x` is the pre-1.0 compatibility line. The source and Git tag are public;
> npm registry publication will follow after the first external integration.

[Русская версия](README.ru.md) · [Complete guide](docs/en/guide.md) ·
[OpenAPI contract](https://github.com/VediSMM/api-contract)

## Install

Until the npm release is enabled, install the immutable Git tag directly:

```bash
npm install github:VediSMM/sdk-typescript#v0.10.0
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

Contract version: `1.19.0` · operation count: `119` · contract SHA-256:
`98c34d9eb8cb976622174f35b2f71ce43f891ccc4463d8a86d3676e234847db9`.

MIT licensed. Security reports: [SECURITY.md](SECURITY.md).

## Photo layout for VK community posts

For a regular VK community post with 2–10 photos and no other media, send `vk_photo_layout` alongside `media_ids`. Use `"grid"` for a grid or `"carousel"` for the default carousel. Omit the field on PATCH to keep the saved choice. This setting has no effect on stories, personal pages or other networks.

## Photos in a VK first comment

Upload JPEG or PNG images with the media upload operation. Pass up to ten media IDs in `first_comment_media_ids` in the JSON body for creating or updating a draft. Use `media_ids` for the post body. Select at least one VK wall destination with native photo upload available and optionally set `first_comment`. VK may process photos during upload. Other eligible destinations receive the text comment. For an update, an empty list clears the images and omission preserves them.

To retain original bytes and metadata in VediSMM storage, set the text multipart field `preserve_original` to `true`.

Append the field with `form.append("preserve_original", "true")` in the same `FormData` as the file.

## Agency clients

The agency service exposes `listAgencyClients`, `inviteAgencyClient` and `revokeAgencyClient` using `agency:read` / `agency:write`. Clients confirm invitations in the web dashboard.

## Share a VK community post to stories

Send `{"account_ids":[42],"content":"News","vk_story":true}` to `POST /posts/constraints` before creating a draft. Replace 42 with a connected VK community account ID. The same optional top-level boolean works for creating or updating a post and for plugin drafts. It defaults to false. On PATCH, omit it to preserve the choice or send false to clear it. Review `options.vk_story` on a post and `vk_story` in preflight before confirming.

After each successful community wall post, a separate story links to that post. It uses the first photo or MP4 attachment, or a text card if there is no media. This includes scheduled posts. Check the story separately if it fails. Do not republish the wall post. Personal pages and standalone stories are excluded.

Use `comments_disabled_for` with `["vk","ok"]` to close comments on selected networks. Omit the first comment there. For a VK carousel, `vk_photo_crops` takes one rectangle per selected photo, for example `[{"media_id":31,"x":0,"y":0,"width":10000,"height":8000}]`. Coordinates start at the top left, in ten-thousandths of each original dimension. Send [] on PATCH to reset either list.

[All 119 operations, parameters, permissions and responses](https://vedismm.ru/docs/api) include VK post analytics and mobile activity, comments, thread details and replies.

## VK community message button

Send `"vk_message_button": true` at the top level of a constraint check or draft request. Connect a community via VK ID, enable its messages and attach 1–10 photos without video. The button opens the chat of the publishing community. Check `options.vk_message_button` in the post response and `vk_message_button` at preflight. Omit the field on PATCH to keep the choice or send `false` to disable it. Obtain fresh approval after changes.

## Request limits

Authenticated requests send `sdk-typescript` in `X-VediSMM-Client`. API, MCP, SDK and plugin requests share a per-user quota. On HTTP 429, wait for the number of seconds in `Retry-After`. Check usage in the [dashboard](https://vedismm.ru/app/api).

## Audience report

Use `getAnalyticsAudienceReport` under analytics with `analytics:read`. Example request `GET /api/v1/analytics/audience-report?days=30&limit=20&page=1`. Optionally filter by `network` and `account_id`. Read today's UTC totals from `data.overview` and `groups`, latest account readings from `rows` and 7, 30 or 90 days of history including both boundaries from `series`. While `has_more` is true, increment `page` for more accounts. Never sum page summaries. `null` means unavailable. Changes over 1, 7 and 30 days compare objects measured on both dates.

Use `/analytics/audience-report` for integrations. The `/mobile/audience` endpoint requires a mobile app session.
