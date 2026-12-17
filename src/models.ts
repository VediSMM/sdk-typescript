import type { CalendarDate, JsonObject, JsonValue } from "./types.js";

export interface ApiEnvelope<T> {
  readonly data: T;
}

export interface CursorMeta {
  readonly next_cursor: string | null;
  readonly has_more: boolean;
  readonly limit: number;
}

export interface CursorEnvelope<T> {
  readonly data: readonly T[];
  readonly meta: CursorMeta;
  readonly links?: Readonly<{ readonly next?: string | null }>;
}

export interface ProblemDocument {
  readonly type?: string;
  readonly title?: string;
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly errors?: JsonObject | readonly JsonValue[];
  readonly request_id?: string;
}

export interface ResourceIdentity {
  readonly id: string | number;
}

export interface TrackingSettings {
  readonly shorten_links: boolean;
  readonly add_source: boolean;
}

export const DEFAULT_TRACKING_SETTINGS: Readonly<TrackingSettings> = Object.freeze({
  shorten_links: false,
  add_source: false,
});

export interface PostTrackingRequestOptions {
  readonly tracking: TrackingSettings;
}

/** Only ordinary VK community posts with 2–10 photos use this layout. */
export type VkPhotoLayout = "carousel" | "grid";

export type VkPhotoCrop = {
  readonly media_id: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type PostConstraintRequest = {
  readonly vk_story?: boolean;
  readonly vk_message_button?: boolean;
  readonly vk_photo_crops?: VkPhotoCrop[];
  readonly comments_disabled_for?: ("vk" | "ok")[];
  readonly format?: "post" | "story";
  readonly content?: string;
  readonly link?: string | null;
  readonly account_ids?: number[];
  readonly group_ids?: number[];
  readonly media_ids?: number[];
  readonly vk_photo_layout?: VkPhotoLayout;
  readonly content_overrides?: Record<string, string>;
  readonly append_signature?: boolean;
  readonly first_comment?: string;
  readonly first_comment_attachment_mode?: "photo" | "document";
  readonly first_comment_media_ids?: number[];
};

export type PostCreateRequest = PostConstraintRequest & {
  readonly title?: string;
  readonly options?: { readonly tracking: Readonly<TrackingSettings> };
};

/** Omit vk_photo_layout on PATCH to keep the current layout. */
export type PostUpdateRequest = PostCreateRequest;

export type PluginDraftRequest = Omit<PostCreateRequest, "format"> & {
  readonly project_id: string;
};

export type PostResponse = ApiEnvelope<JsonObject & {
  readonly id: number;
  readonly options: JsonObject & { readonly vk_story: boolean; readonly vk_message_button: boolean; readonly vk_photo_crops: VkPhotoCrop[]; readonly comments_disabled_for: ("vk" | "ok")[]; readonly vk_photo_layout: VkPhotoLayout };
}>;

export type PublicationPreflightResponse = ApiEnvelope<JsonObject & {
  readonly post_id: number;
  readonly vk_story: boolean; readonly vk_message_button: boolean; readonly vk_photo_crops: VkPhotoCrop[]; readonly comments_disabled_for: ("vk" | "ok")[]; readonly vk_photo_layout: VkPhotoLayout;
}>;

export interface TrackingLinkCreateRequest {
  readonly destination_url: string;
}

export interface TrackingLink {
  readonly id: number;
  readonly code: string;
  readonly short_url: string;
  readonly destination_url: string;
  readonly version: number;
  readonly disabled_at: string | null;
  readonly archived_at: string | null;
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export type TrackingLinkResponse = ApiEnvelope<TrackingLink>;
export type TrackingLinkListResponse = CursorEnvelope<TrackingLink>;

export interface TrackingAnalyticsFilter {
  readonly from: CalendarDate;
  readonly to: CalendarDate;
  readonly link_id: number | null;
  readonly post_id: number | null;
  readonly network: string | null;
}

export interface TrackingAnalyticsResourceMeta {
  readonly filter: TrackingAnalyticsFilter;
}

export interface TrackingAnalyticsPageMeta extends TrackingAnalyticsResourceMeta, CursorMeta {}

export interface TrackingAnalyticsMetrics {
  readonly human_clicks: number;
  readonly unique_visitors: number;
  readonly unknown_bot_clicks: number;
  readonly known_bot_clicks: number;
}

export interface TrackingAnalyticsSummary extends TrackingAnalyticsMetrics {}

export interface TrackingAnalyticsTimeseriesRow extends TrackingAnalyticsMetrics {
  readonly date: CalendarDate;
}

export interface TrackingAnalyticsLinkRow extends TrackingAnalyticsMetrics {
  readonly link_id: number;
  readonly code: string;
  readonly post_id: number | null;
  readonly post_target_id: number | null;
  readonly network: string;
}

export interface TrackingAnalyticsPostRow extends TrackingAnalyticsMetrics {
  readonly post_id: number;
  readonly post_target_id: number | null;
  readonly title: string | null;
  readonly network: string;
}

export type TrackingSourceType =
  | "referer"
  | "utm_source"
  | "utm_medium"
  | "utm_campaign"
  | "utm_term"
  | "utm_content";

export interface TrackingAnalyticsSourceRow extends TrackingAnalyticsMetrics {
  readonly source_type: TrackingSourceType;
  readonly value: string;
}

export interface TrackingGeoCountry {
  readonly country_code: string;
  readonly human_clicks: number;
}

export interface TrackingGeoFeatureProperties {
  readonly country_code: string;
  readonly region_name: string;
  readonly city_name: string;
  readonly human_clicks: number;
}

export interface TrackingGeoPoint {
  readonly type: "Point";
  readonly coordinates: readonly [longitude: number, latitude: number];
}

export interface TrackingGeoFeature {
  readonly type: "Feature";
  readonly geometry: TrackingGeoPoint;
  readonly properties: TrackingGeoFeatureProperties;
}

export interface TrackingGeoFeatureCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly TrackingGeoFeature[];
}

export interface TrackingAnalyticsGeo {
  readonly countries: readonly TrackingGeoCountry[];
  readonly cities: TrackingGeoFeatureCollection;
}

export interface TrackingAnalyticsResponse<T> {
  readonly data: T;
  readonly meta: TrackingAnalyticsResourceMeta;
}

export interface TrackingAnalyticsPage<T> {
  readonly data: readonly T[];
  readonly meta: TrackingAnalyticsPageMeta;
}

export type TrackingAnalyticsSummaryResponse = TrackingAnalyticsResponse<TrackingAnalyticsSummary>;
export type TrackingAnalyticsTimeseriesResponse = TrackingAnalyticsResponse<
  readonly TrackingAnalyticsTimeseriesRow[]
>;
export type TrackingAnalyticsLinkListResponse = TrackingAnalyticsPage<TrackingAnalyticsLinkRow>;
export type TrackingAnalyticsPostListResponse = TrackingAnalyticsPage<TrackingAnalyticsPostRow>;
export type TrackingAnalyticsSourceListResponse = TrackingAnalyticsPage<TrackingAnalyticsSourceRow>;
export type TrackingAnalyticsGeoResponse = TrackingAnalyticsResponse<TrackingAnalyticsGeo>;
