# Changelog

## [0.9.1] - 2026-12-23

- Sync OpenAPI 1.17.1 and document VK community key verification, scoped drafts and workspace rate limits.

## [0.9.0] - 2026-12-20

- Add getAnalyticsAudienceReport for per-network and per-account audience totals, changes and history (analytics:read, OpenAPI 1.17.0).

## [0.8.1] - 2026-12-19

- The SDK identifies itself in authenticated requests. The operations manifest now matches OpenAPI 1.15.0.

## [0.8.0] - 2026-12-17

- Support the opt-in VK community message button via `vk_message_button` in OpenAPI 1.13.0.

## [0.7.0] - 2026-12-16

- Support optional linked VK community stories, comment controls and carousel photo crops.
- Sync all 117 OpenAPI 1.12.0 operations including VK analytics and four mobile endpoints.

## [0.6.0] - 2026-12-15

- Added optional `vk_photo_layout` for VK community posts in drafts, updates, constraint checks and plugin drafts. Omitting it on PATCH preserves the saved layout.
- Typed post responses now expose the saved layout in `data.options.vk_photo_layout` and plugin preflight exposes `data.vk_photo_layout`.
- Synchronized all 112 operations with OpenAPI 1.9.0.

## [0.5.0] - 2026-12-07

- Added agency client listing, invitation delivery and revocation.
- Adopted the canonical OpenAPI 1.8.0 contract with 112 operations.

All notable changes follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and Semantic Versioning.

## [0.4.0] - 2026-12-06

- Sync the SDK operation catalog with VediSMM API contract 1.6.0.
- Document posting JPEG and PNG photo attachments to the first comment on a VK wall post.

## 0.3.0 — 2026-12-03

- Synchronized the public API operation catalog, including projects and agent publication operations.
- Added calendar readiness, CSV validation and commit, and recovery of individual skipped publication targets.

## [0.2.0] - 2026-08-15

### Added

- Typed `trackingLinks` create/list/get/disable/archive service with required
  idempotency and strong ETag options, plus cursor iteration and no destination
  update surface.
- Typed `trackingAnalytics` summary/timeseries/links/posts/sources/geo service,
  strict date/network filters, cursor iterators, and local GeoJSON models.
- Canonical post `TrackingSettings` shape and frozen false/false defaults.

### Changed

- Synchronized the generated catalog to API contract 1.1.0: 94 operations at
  SHA-256 `08e7b140c93a1ef16aa54de509799388e8b01da36b93e47e9733a36e57e40f8a`.
- Operation capabilities remain generic strings so new protocol-derived flags
  do not require a hand-maintained SDK enum.

## [0.1.1] - 2026-07-20

### Fixed

- Authenticated calls now send the same in-memory credential through both
  `Authorization: Bearer` and the API's `X-API-Token` proxy fallback.
- `X-API-Token` is SDK-managed so custom headers cannot replace the credential.

## [0.1.0] - 2026-07-19

### Added

- Complete 83-operation user API v1 catalog and named domain services.
- Secure ESM fetch transport, typed Problem Details errors, bounded retry policy,
  token redaction, multipart uploads, and streaming downloads.
- Cursor pagination, publication-job polling, idempotency, ETag support, and
  raw-byte webhook signature/replay helpers.
- English/Russian documentation, checked example, tests, package inspection,
  and pinned minimal-permission CI.
