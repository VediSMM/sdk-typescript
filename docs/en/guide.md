# TypeScript SDK guide

## Configuration and authentication

`VediSMM` defaults to `https://vedismm.ru/api/v1`. Pass a token string or an
async provider; the SDK never persists it. The provider is called once per
authenticated logical request and is not called for `ping`, registration, or
other public operations.

Authenticated calls send the same in-memory credential through both the
standard `Authorization: Bearer` header and VediSMM's `X-API-Token` fallback.
This keeps authentication working behind proxies that remove `Authorization`;
the API gives `Authorization` priority. Both headers are SDK-managed and must
never be logged.

```ts
const sdk = new VediSMM({
  accessToken: () => tokenVault.read(),
  timeoutMs: 30_000,
  maxRetries: 2,
});
```

A custom `baseUrl` must be HTTPS. Plain HTTP is accepted only for localhost
tests. User info, query strings, and fragments in `baseUrl` are rejected.
Authenticated requests use `redirect: "manual"`; the SDK does not forward a
Bearer token to another origin.

## Calling operations

All 126 canonical operations are exposed under domain services using stable
OpenAPI `operationId` values:

```ts
await sdk.posts.createPostDraft({
  idempotencyKey: createIdempotencyKey(),
  body: { title: "Launch", content: "Text", account_ids: [42] },
});

await sdk.posts.updatePostDraft({
  path: { id: 101 },
  ifMatch: '"3"',
  body: { title: "Revised" },
});
```

Path values are percent-encoded. Query arrays are emitted as repeated keys.
Custom `Authorization`, `Host`, `Content-Length`, `Idempotency-Key`, and
`If-Match` headers cannot override the safe client values.

## Errors

Catch the narrowest useful class: `RateLimitError`,
`PreconditionFailedError`, `TimeoutError`, `CancelledError`, `DecodeError`,
`RedirectError`, `TransportError`, or the general `ApiError`. API errors retain
`status`, stable `code`, safe `detail`, validation `errors`, `requestId`, and a
bounded `retryAfterMs`. Error messages, nested validation data, and transport
causes redact known credentials.

```ts
try {
  await sdk.profile.getMe();
} catch (error) {
  if (error instanceof ApiError) console.error(error.code, error.requestId);
}
```

## Idempotency and retries

Use `createIdempotencyKey()` once per logical mutation and keep it if your own
application retries later. The SDK preserves the same key across its bounded
attempts. Unsafe requests without a key are never retried. Safe/idempotent
requests retry only selected transient statuses and transport failures, honor a
bounded `Retry-After`, and use exponential backoff with jitter.

## ETag concurrency

Save `result.etag` and pass it back as `ifMatch` for versioned updates. A `412`
becomes `PreconditionFailedError`; re-read the resource before deciding whether
to retry.

## Photo layout for VK community posts

For a regular VK community post with 2–10 photos and no other media, send `vk_photo_layout` alongside `media_ids`. Use `"grid"` for a grid or `"carousel"` for the default carousel. Omit the field on PATCH to keep the saved choice. This setting has no effect on stories, personal pages or other networks.

Use a connected community account ID and the IDs of two uploaded photos. The example checks the constraints and saves a draft without publishing it.

```ts
import { createIdempotencyKey, type PostConstraintRequest } from "@vedismm/sdk";

const body: PostConstraintRequest = {
  account_ids: [42], media_ids: [31, 32], vk_photo_layout: "grid",
};
await sdk.posts.checkPostConstraints({ body });
const saved = await sdk.posts.createPostDraft({ body, idempotencyKey: createIdempotencyKey() });
console.log(saved.data.data.options.vk_photo_layout);
```

Use `updatePostDraft` with the current ETag and `{"vk_photo_layout": "carousel"}` to switch back. For `createPluginPublicationDraft`, add `project_id` to the request. The saved post returns `data.options.vk_photo_layout`. Review `data.vk_photo_layout` in the response from `preflightPluginPublication` before approving the publication.

## Tracking links and click analytics

`trackingLinks` provides the complete immutable lifecycle. Creation requires a
stable idempotency key. `disable` and `archive` require the latest strong ETag;
use the `etag` returned by create/get. Disabling stops redirects, while
archiving removes a link from collection pages without changing its redirect.
There is intentionally no destination update method: create a new link for a
different destination.

```ts
const created = await sdk.trackingLinks.create(
  { destination_url: "https://example.com/article?campaign=launch#details" },
  { idempotencyKey: createIdempotencyKey() },
);

const link = created.data.data;
await sdk.trackingLinks.archive(link.id, { ifMatch: created.etag! });

for await (const active of sdk.trackingLinks.iterate({ limit: 50 })) {
  console.log(active.short_url);
}
```

`trackingAnalytics` has six typed endpoints: `summary`, `timeseries`, `links`,
`posts`, `sources`, and `geo`. Every call requires an inclusive UTC date range
of at most 366 days and accepts optional `link_id`, `post_id`, and exact network
filters. The three list endpoints have typed cursor iterators
(`iterateLinks`, `iteratePosts`, and `iterateSources`) that preserve the full
filter and follow only the opaque cursor returned by the server.

```ts
const filter = {
  from: "2026-08-01",
  to: "2026-08-13",
  network: "telegram",
} as const;

const summary = await sdk.trackingAnalytics.summary(filter);
const geo = await sdk.trackingAnalytics.geo(filter);
console.log(summary.data.data.unique_visitors, geo.data.data.countries);
```

Geo cities are a local GeoJSON `FeatureCollection` with coarse `[longitude,
latitude]` points. The API exposes privacy-safe aggregates only—never raw IP,
User-Agent, fingerprints, ciphertext, full referer paths, or external tile
URLs.

Post shortening and source attribution are opt-in. `TrackingSettings` always
contains both booleans; `DEFAULT_TRACKING_SETTINGS` is the frozen canonical
`{ shorten_links: false, add_source: false }` value.

```ts
await sdk.posts.createPostDraft({
  idempotencyKey: createIdempotencyKey(),
  body: {
    title: "Launch",
    content: "Read https://example.com/article",
    account_ids: [42],
    options: {
      tracking: { shorten_links: true, add_source: true },
    },
  },
});
```

## Pagination

`paginate` follows only `meta.next_cursor` returned by the server, detects cursor
loops, and supports cancellation:

```ts
for await (const post of paginate<Post>(sdk, "listPosts", {
  query: { limit: 50 },
  signal,
})) {
  consume(post);
}
```

## Media

Pass `FormData` to `uploadMedia`; the runtime supplies the multipart boundary.
Do not set `Content-Type` manually. Binary download methods return a
`ReadableStream<Uint8Array>` in `result.data`, so callers can stream to disk or a
browser sink without buffering the complete file.

## Jobs

`waitForJob` polls `getPublicationJob` with a finite timeout and cancellation.
It returns `succeeded` and `partially_succeeded` terminal states, and throws
`JobFailedError` for `failed` or `cancelled` without hiding the final job object.

## Webhooks

Pass the exact raw request bytes, not parsed/re-encoded JSON, to
`verifyWebhookSignature`. The helper checks the `v1=` HMAC-SHA256 signature in
constant time and enforces a timestamp tolerance. For replay protection, supply
an atomic `ReplayStore.claim(eventId)` implementation backed by your database or
cache; it must return `true` only for a newly claimed ID.

## Custom transport and observability

Provide a `fetch` implementation for proxies, tracing, or deterministic tests.
It receives a fully encoded URL and safe request options. Never log the raw
`Authorization` or webhook-secret values in the custom transport.


## Calendar readiness, CSV import, and publishing recovery

| Operation | SDK |
| --- | --- |
| Readiness | `sdk.calendar.getCalendarReadiness` |
| Preview import | `sdk.calendar.previewCalendarImport` |
| Commit import | `sdk.calendar.commitCalendarImport` |
| Recover copy | `sdk.jobs.recoverPostTarget` |

Fetch calendar readiness for the next seven days to see affected posts and the recommended reconnect action for each account. Look at the per-target status and recovery information when a post has multiple destinations. Successful and uncertain targets are excluded from the recovery workflow.

For CSV import, upload image files to private media first and supply a filename-to-media-ID map together with the CSV text. Inspect the preview rows and resolve blocking errors. To schedule the reviewed batch, submit the same input plus `preview_hash` and a fresh `Idempotency-Key`. A changed preview must be reviewed again. Save the key to replay the same submission after a network interruption.

Use the account connection workflow for authorized reconnection. Once repaired, submit the exact skipped `target_id` to the recovery operation. Include the optional post `version` to detect a stale selection. To recover at a later time, provide a future RFC 3339 `scheduled_at`. Check the returned publication job before treating delivery as complete. See the [REST documentation](https://vedismm.ru/docs/api).

## Share a VK community post to stories

Send `{"account_ids":[42],"content":"News","vk_story":true}` to `POST /posts/constraints` before creating a draft. Replace 42 with a connected VK community account ID. The same optional top-level boolean works for creating or updating a post and for plugin drafts. It defaults to false. On PATCH, omit it to preserve the choice or send false to clear it. Review `options.vk_story` on a post and `vk_story` in preflight before confirming.

After each successful community wall post, a separate story links to that post. It uses the first photo or MP4 attachment, or a text card if there is no media. This includes scheduled posts. Check the story separately if it fails. Do not republish the wall post. Personal pages and standalone stories are excluded.

Use `comments_disabled_for` with `["vk","ok"]` to close comments on selected networks. Omit the first comment there. For a VK carousel, `vk_photo_crops` takes one rectangle per selected photo, for example `[{"media_id":31,"x":0,"y":0,"width":10000,"height":8000}]`. Coordinates start at the top left, in ten-thousandths of each original dimension. Send [] on PATCH to reset either list.

[All 126 operations, parameters, permissions and responses](https://vedismm.ru/docs/api) include VK post analytics and mobile activity, comments, thread details and replies.

## VK community message button

Send `"vk_message_button": true` at the top level of a constraint check or draft request. Connect a community via VK ID, enable its messages and attach 1–10 photos without video. The button opens the chat of the publishing community. Check `options.vk_message_button` in the post response and `vk_message_button` at preflight. Omit the field on PATCH to keep the choice or send `false` to disable it. Obtain fresh approval after changes.

## Audience report

Use `getAnalyticsAudienceReport` under analytics with `analytics:read`. Example request `GET /api/v1/analytics/audience-report?days=30&limit=20&page=1`. Optionally filter by `network` and `account_id`. Read today's UTC totals from `data.overview` and `groups`, latest account readings from `rows` and 7, 30 or 90 days of history including both boundaries from `series`. While `has_more` is true, increment `page` for more accounts. Never sum page summaries. `null` means unavailable. Changes over 1, 7 and 30 days compare objects measured on both dates.

Use `/analytics/audience-report` for integrations. The `/mobile/audience` endpoint requires a mobile app session.

<!-- vedismm:begin -->
## Read-only analytics for one VK community

Use an owner session with `createPersonalToken`. Pass `vk_account_id` from `listAccounts` and only `analytics:read` in `scopes`. The token permits `getAnalyticsAudienceReport` and `listAnalyticsVkPosts` for that connection only. Omit `account_id` and `group_id`. Use a separate publishing token. [REST examples](https://vedismm.ru/docs/api#vk-analytics-token)

## Agency client sites

Ask the owner to enable ChatGPT and API under agency access. In the agency client list choose Site token. Use it as the server-side Bearer token for this site only. Isolate configuration per client. Check destinations and start with a draft. Reset stored destination, project and post IDs when switching clients. Stop queued retries after revocation and obtain a new token after renewed consent. Never send credentials to chat or browser code.

## Connecting VK and limiting access to one community

For `startAccountConnection` use `accounts:write`, a new `Idempotency-Key` and `{"network":"vk","mode":"manual","credentials":{"access_token":"<community key>","community":"club123"}}`. VediSMM verifies ownership and wall permission. Omit `community` to infer the owner from the key. Use VK ID for video.

To restrict an integration, pass the VediSMM connection ID from `listAccounts` as `vk_account_id` in `createPersonalToken`. With this token send `{"account_ids":[42],"content":"Draft"}` to `createPostDraft`. Replace 42 with your connection ID. For HTTP 403 `community_token_restricted`, check the destination and use only files uploaded with this token. [Verify without publishing](https://vedismm.ru/docs/api#vk-community-token)

All integrations in a workspace share 120 requests per minute and 3000 per hour. On HTTP 429, wait for `Retry-After`.

## Threads

When Threads is available, use OAuth. Read `token_expires_at` and `recommended_action` from `listAccounts`. For `reconnect`, ask the owner to sign in again. Check the job and the individual target for publication confirmation. A container ID alone cannot confirm success. If the outcome is unknown, check the profile before retrying.

## RSS and Atom

Use an owner token with `posts:read` to call `POST /api/v1/rss/preview`. Include the source ID and current version for edits. Show examples, mode, schedule and targets. After approval send the same settings and single-use `preview_token` within 15 minutes to `POST /api/v1/rss/sources` or `PUT /api/v1/rss/sources/{id}`. Existing entries are skipped. Writes require `posts:write`, `posts:publish` and a fresh Idempotency-Key per action. Reuse the key only to retry the same request after transport failure. To pause, send JSON containing `version` to `POST /api/v1/rss/sources/{id}/pause`. On conflict read the source again and confirm changes.
<!-- vedismm:end -->
