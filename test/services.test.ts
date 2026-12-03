import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_TRACKING_SETTINGS,
  type TrackingAnalyticsFilter,
  type TrackingAnalyticsFilterInput,
  type TrackingAnalyticsGeoResponse,
  type TrackingOperationResponseMap,
  type TrackingSettings,
  VediSMMClient,
} from "../src/index.js";
import { OPERATIONS } from "../src/operations.js";
import { SERVICE_OPERATION_IDS, VediSMM } from "../src/services.js";

test("assigns every operation to exactly one public domain service", () => {
  const owned = Object.values(SERVICE_OPERATION_IDS).flat();
  assert.equal(owned.length, 108);
  assert.equal(new Set(owned).size, 108);
  assert.deepEqual([...owned].sort(), Object.keys(OPERATIONS).sort());
});

test("exposes named service methods that delegate to the exact operation", async () => {
  const calls: Array<{ url: string; method: string; body: string }> = [];
  const sdk = new VediSMM({
    accessToken: "token",
    fetch: async (input, init) => {
      calls.push({ url: String(input), method: String(init?.method), body: String(init?.body) });
      return new Response(JSON.stringify({ data: { id: 7 } }), {
        status: 201,
        headers: { "content-type": "application/json" },
      });
    },
  });

  const result = await sdk.posts.createPostDraft<{ data: { id: number } }>({
    idempotencyKey: "post-1",
    body: { title: "Post", account_ids: [2] },
  });

  assert.equal(result.data.data.id, 7);
  assert.deepEqual(calls, [
    {
      url: "https://vedismm.ru/api/v1/posts",
      method: "POST",
      body: '{"title":"Post","account_ids":[2]}',
    },
  ]);
  assert.equal(typeof sdk.webhooks.retryWebhookDelivery, "function");
  assert.equal(typeof sdk.system.getOpenApi, "function");
});

test("exposes typed tracking lifecycle and analytics methods with protocol options", async () => {
  const requests: Array<{
    readonly path: string;
    readonly method: string;
    readonly body: string | undefined;
    readonly idempotencyKey: string | null;
    readonly ifMatch: string | null;
  }> = [];
  const sdk = new VediSMM({
    accessToken: "token",
    fetch: async (input, init) => {
      const url = new URL(String(input));
      const headers = new Headers(init?.headers);
      requests.push({
        path: `${url.pathname}${url.search}`,
        method: String(init?.method),
        body: init?.body === undefined ? undefined : String(init.body),
        idempotencyKey: headers.get("idempotency-key"),
        ifMatch: headers.get("if-match"),
      });
      return new Response(JSON.stringify({ data: {}, meta: { filter: {} } }), {
        status: String(init?.method) === "POST" && url.pathname === "/api/v1/tracking-links" ? 201 : 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  await sdk.trackingLinks.create(
    { destination_url: "https://example.com/a?utm_source=kept#fragment" },
    { idempotencyKey: "create-1" },
  );
  await sdk.trackingLinks.disable(42, { ifMatch: '"v3"' });
  await sdk.trackingAnalytics.geo({ from: "2026-08-01", to: "2026-08-13" });

  assert.deepEqual(requests, [
    {
      path: "/api/v1/tracking-links",
      method: "POST",
      body: '{"destination_url":"https://example.com/a?utm_source=kept#fragment"}',
      idempotencyKey: "create-1",
      ifMatch: null,
    },
    {
      path: "/api/v1/tracking-links/42/disable",
      method: "POST",
      body: undefined,
      idempotencyKey: null,
      ifMatch: '"v3"',
    },
    {
      path: "/api/v1/tracking-analytics/geo?from=2026-08-01&to=2026-08-13",
      method: "GET",
      body: undefined,
      idempotencyKey: null,
      ifMatch: null,
    },
  ]);
});

test("maps every tracking endpoint to its canonical path and encoded query", async () => {
  const requests: Array<{ readonly path: string; readonly method: string; readonly ifMatch: string | null }> = [];
  const sdk = new VediSMM({
    accessToken: "token",
    fetch: async (input, init) => {
      const url = new URL(String(input));
      requests.push({
        path: `${url.pathname}${url.search}`,
        method: String(init?.method),
        ifMatch: new Headers(init?.headers).get("if-match"),
      });
      return new Response(JSON.stringify({ data: [], meta: { filter: {}, next_cursor: null, has_more: false, limit: 20 } }), {
        headers: { "content-type": "application/json" },
      });
    },
  });

  await sdk.trackingLinks.list({ cursor: "opaque +/=", limit: 5 });
  await sdk.trackingLinks.get(7);
  await sdk.trackingLinks.archive(7, { ifMatch: '"v4"' });
  await sdk.trackingAnalytics.summary({
    from: "2026-08-01",
    to: "2026-08-13",
    link_id: 7,
    post_id: 9,
    network: "telegram",
  });
  await sdk.trackingAnalytics.timeseries({ from: "2026-08-01", to: "2026-08-13" });
  await sdk.trackingAnalytics.links({
    from: "2026-08-01",
    to: "2026-08-13",
    cursor: "link cursor",
    limit: 10,
  });
  await sdk.trackingAnalytics.posts({ from: "2026-08-01", to: "2026-08-13" });
  await sdk.trackingAnalytics.sources({ from: "2026-08-01", to: "2026-08-13" });

  assert.deepEqual(requests, [
    { path: "/api/v1/tracking-links?cursor=opaque+%2B%2F%3D&limit=5", method: "GET", ifMatch: null },
    { path: "/api/v1/tracking-links/7", method: "GET", ifMatch: null },
    { path: "/api/v1/tracking-links/7/archive", method: "POST", ifMatch: '"v4"' },
    {
      path: "/api/v1/tracking-analytics/summary?from=2026-08-01&to=2026-08-13&link_id=7&post_id=9&network=telegram",
      method: "GET",
      ifMatch: null,
    },
    {
      path: "/api/v1/tracking-analytics/timeseries?from=2026-08-01&to=2026-08-13",
      method: "GET",
      ifMatch: null,
    },
    {
      path: "/api/v1/tracking-analytics/links?from=2026-08-01&to=2026-08-13&cursor=link+cursor&limit=10",
      method: "GET",
      ifMatch: null,
    },
    { path: "/api/v1/tracking-analytics/posts?from=2026-08-01&to=2026-08-13", method: "GET", ifMatch: null },
    { path: "/api/v1/tracking-analytics/sources?from=2026-08-01&to=2026-08-13", method: "GET", ifMatch: null },
  ]);
  assert.equal(requests.some((request) => request.method === "PUT" || request.method === "PATCH"), false);
  assert.equal("update" in sdk.trackingLinks, false);
});

test("typed tracking iterators preserve filters and follow only server cursors", async () => {
  const requests: string[] = [];
  const sdk = new VediSMM({
    accessToken: "token",
    fetch: async (input) => {
      const url = new URL(String(input));
      requests.push(`${url.pathname}${url.search}`);
      const cursor = url.searchParams.get("cursor");
      return new Response(
        JSON.stringify({
          data: [{ link_id: cursor === null ? 1 : 2 }],
          meta: {
            filter: { from: "2026-08-01", to: "2026-08-13", link_id: null, post_id: null, network: null },
            next_cursor: cursor === null ? "next+/=" : null,
            has_more: cursor === null,
            limit: 1,
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    },
  });

  const ids: number[] = [];
  for await (const row of sdk.trackingAnalytics.iterateLinks({
    from: "2026-08-01",
    to: "2026-08-13",
    network: "telegram",
    limit: 1,
  })) {
    ids.push(row.link_id);
  }

  assert.deepEqual(ids, [1, 2]);
  assert.deepEqual(requests, [
    "/api/v1/tracking-analytics/links?from=2026-08-01&to=2026-08-13&network=telegram&limit=1",
    "/api/v1/tracking-analytics/links?from=2026-08-01&to=2026-08-13&network=telegram&limit=1&cursor=next%2B%2F%3D",
  ]);
});

test("exports canonical post tracking defaults", () => {
  const settings: TrackingSettings = DEFAULT_TRACKING_SETTINGS;
  assert.deepEqual(settings, { shorten_links: false, add_source: false });
  assert.equal(Object.isFrozen(DEFAULT_TRACKING_SETTINGS), true);
});

const assertCompileTimeTrackingSurface = (
  sdk: VediSMM,
  geo: TrackingAnalyticsGeoResponse,
): void => {
  const point: readonly [number, number] = geo.data.cities.features[0]!.geometry.coordinates;
  void point;

  const validFilter: TrackingAnalyticsFilterInput = {
    from: "2026-08-01",
    to: "2026-08-13",
    network: "telegram",
  };
  void validFilter;

  const responseFilter: TrackingAnalyticsFilter = {
    from: "2026-08-01",
    to: "2026-08-13",
    link_id: null,
    post_id: null,
    network: "future_network_key",
  };
  void responseFilter;

  const invalidFilter: TrackingAnalyticsFilterInput = {
    from: "2026-08-01",
    to: "2026-08-13",
    // @ts-expect-error unknown network keys must be rejected by the public type
    network: "spotify",
  };
  void invalidFilter;

  // @ts-expect-error destination updates are intentionally absent
  void sdk.trackingLinks.update;
  // @ts-expect-error creation requires the canonical Idempotency-Key option
  void sdk.trackingLinks.create({ destination_url: "https://example.com" });
  // @ts-expect-error lifecycle mutation requires the canonical strong If-Match option
  void sdk.trackingLinks.disable(1, {});
};
void assertCompileTimeTrackingSurface;

const assertLowLevelTrackingInference = async (client: VediSMMClient): Promise<void> => {
  const response = await client.call("getTrackingAnalyticsGeo", {
    query: { from: "2026-08-01", to: "2026-08-13" },
  });
  const collectionType: "FeatureCollection" = response.data.data.cities.type;
  void collectionType;

  const responseMap: TrackingOperationResponseMap | undefined = undefined;
  void responseMap;

  const compatibility = await client.call<{ readonly data: { readonly custom: true } }>("getTrackingLink", {
    path: { id: 1 },
  });
  const custom: true = compatibility.data.data.custom;
  void custom;
};
void assertLowLevelTrackingInference;

test("sends calendar readiness, CSV preflight, CSV commit and per-target recovery", async () => {
  const calls: Array<[string, string | null]> = [];
  const sdk = new VediSMM({ accessToken: "token", fetch: async (input, init) => {
    calls.push([new URL(String(input)).pathname + new URL(String(input)).search, new Headers(init?.headers).get("idempotency-key")]);
    return new Response(JSON.stringify({ data: {} }), { headers: { "content-type": "application/json" } });
  } });
  const csv = "scheduled_at,content\n2030-12-04 09:00,Test";
  await sdk.calendar.getCalendarReadiness({ query: { days: 7 } });
  await sdk.calendar.previewCalendarImport({ body: { csv, account_ids: [11] } });
  await sdk.calendar.commitCalendarImport({ body: { csv, account_ids: [11], preview_hash: "reviewed" }, idempotencyKey: "batch-1" });
  await sdk.jobs.recoverPostTarget({ path: { id: 41 }, body: { target_id: 53, version: 2 }, idempotencyKey: "recovery-1" });
  assert.deepEqual(calls, [
    ["/api/v1/calendar/readiness?days=7", null],
    ["/api/v1/calendar/import/preview", null],
    ["/api/v1/calendar/import/commit", "batch-1"],
    ["/api/v1/posts/41/recover", "recovery-1"],
  ]);
});
