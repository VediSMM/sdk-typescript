import type { OPERATIONS } from "./operations.js";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { readonly [key: string]: JsonValue };

export type OperationId = keyof typeof OPERATIONS;
export type PathParameters = Readonly<Record<string, string | number>>;
export type QueryValue = string | number | boolean | null | readonly (string | number | boolean)[];
export type QueryParameters = Readonly<Record<string, QueryValue | undefined>>;

export interface CallOptions {
  readonly path?: PathParameters;
  readonly query?: QueryParameters;
  readonly body?: JsonValue | BodyInit;
  readonly headers?: Readonly<Record<string, string>>;
  readonly idempotencyKey?: string;
  readonly ifMatch?: string;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface ApiResult<T> {
  readonly data: T;
  readonly status: number;
  readonly headers: Headers;
  readonly requestId?: string;
  readonly etag?: string;
}

/** A canonical UTC calendar date (`YYYY-MM-DD`). */
export type CalendarDate = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

export type TrackingNetwork =
  | "vk"
  | "ok"
  | "telegram"
  | "instagram"
  | "facebook"
  | "x"
  | "tumblr"
  | "dzen"
  | "pinterest"
  | "linkedin"
  | "mastodon"
  | "bluesky"
  | "discord"
  | "threads"
  | "reddit"
  | "max"
  | "youtube"
  | "rutube"
  | "tiktok";

export type ServiceCallOptions = Omit<
  CallOptions,
  "path" | "query" | "body" | "idempotencyKey" | "ifMatch"
>;

export interface TrackingLinkCreateOptions extends ServiceCallOptions {
  readonly idempotencyKey: string;
}

export interface TrackingLinkMutationOptions extends ServiceCallOptions {
  readonly ifMatch: string;
}

export interface TrackingLinkListQuery {
  readonly cursor?: string;
  readonly limit?: number;
}

export interface TrackingAnalyticsFilterInput {
  readonly from: CalendarDate;
  readonly to: CalendarDate;
  readonly link_id?: number;
  readonly post_id?: number;
  readonly network?: TrackingNetwork;
}

export interface TrackingAnalyticsPageQuery extends TrackingAnalyticsFilterInput {
  readonly cursor?: string;
  readonly limit?: number;
}
