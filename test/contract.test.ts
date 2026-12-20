import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { OPERATIONS } from "../src/operations.js";

interface ManifestOperation {
  readonly operation_id: string;
  readonly method: string;
  readonly path: string;
  readonly tag: string;
  readonly scopes: readonly string[];
  readonly capabilities: readonly string[];
}

interface Manifest {
  readonly contract_version: string;
  readonly contract_sha256: string;
  readonly operation_count: number;
  readonly operations: readonly ManifestOperation[];
}

const manifest = JSON.parse(
  readFileSync(new URL("../../contract/sdk-operations.json", import.meta.url), "utf8"),
) as Manifest;

test("publishes every canonical operation and no admin operation", () => {
  assert.equal(manifest.contract_version, "1.17.0");
  assert.equal(manifest.contract_sha256, "12bb6045add55a9cd3fc667c88ab9b6b35ed515f898fb8a56d218ee23ded9724");
  assert.equal(manifest.operation_count, 119);
  assert.equal(Object.keys(OPERATIONS).length, 119);
  assert.deepEqual(
    Object.keys(OPERATIONS).sort(),
    manifest.operations.map((item) => item.operation_id).sort(),
  );
  assert.equal(
    Object.values(OPERATIONS).some((item) => item.path.startsWith("/admin")),
    false,
  );
});

test("preserves canonical tracking tags, scopes, and generic protocol capabilities", () => {
  const tracking = Object.fromEntries(
    manifest.operations
      .filter((operation) => operation.tag === "Tracking links" || operation.tag === "Tracking analytics")
      .map((operation) => [operation.operation_id, operation]),
  );

  assert.deepEqual(Object.keys(tracking).sort(), [
    "archiveTrackingLink",
    "createTrackingLink",
    "disableTrackingLink",
    "getTrackingAnalyticsGeo",
    "getTrackingAnalyticsSummary",
    "getTrackingAnalyticsTimeseries",
    "getTrackingLink",
    "listTrackingAnalyticsLinks",
    "listTrackingAnalyticsPosts",
    "listTrackingAnalyticsSources",
    "listTrackingLinks",
  ]);
  assert.deepEqual(
    [tracking.createTrackingLink?.method, tracking.createTrackingLink?.path, tracking.createTrackingLink?.scopes],
    ["post", "/tracking-links", ["tracking:write"]],
  );
  assert.deepEqual(tracking.createTrackingLink?.capabilities, [
    "authenticated",
    "etag_response",
    "idempotency_key",
    "service_unavailable",
  ]);
  assert.deepEqual(tracking.disableTrackingLink?.capabilities, [
    "authenticated",
    "etag_response",
    "optimistic_concurrency",
    "service_unavailable",
  ]);
  assert.deepEqual(tracking.listTrackingAnalyticsLinks?.capabilities, [
    "authenticated",
    "cursor_pagination",
    "service_unavailable",
  ]);
  assert.deepEqual(tracking.getTrackingAnalyticsGeo?.scopes, ["tracking:read"]);

  assert.equal(
    Object.values(OPERATIONS).every((operation) =>
      operation.capabilities.every((capability: string) => capability.length > 0),
    ),
    true,
  );
});
