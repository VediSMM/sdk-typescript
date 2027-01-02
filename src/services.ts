import { VediSMMClient, type VediSMMClientOptions } from "./client.js";
import { paginate } from "./helpers.js";
import type {
  PostCreateRequest,
  PostResponse,
  PublicationPreflightResponse,
  TrackingAnalyticsGeoResponse,
  TrackingAnalyticsLinkListResponse,
  TrackingAnalyticsLinkRow,
  TrackingAnalyticsPostListResponse,
  TrackingAnalyticsPostRow,
  TrackingAnalyticsSourceListResponse,
  TrackingAnalyticsSourceRow,
  TrackingAnalyticsSummaryResponse,
  TrackingAnalyticsTimeseriesResponse,
  TrackingLink,
  TrackingLinkCreateRequest,
  TrackingLinkListResponse,
  TrackingLinkResponse,
} from "./models.js";
import type {
  ApiResult,
  CallOptions,
  JsonObject,
  OperationId,
  ServiceCallOptions,
  TrackingAnalyticsFilterInput,
  TrackingAnalyticsPageQuery,
  TrackingLinkCreateOptions,
  TrackingLinkListQuery,
  TrackingLinkMutationOptions,
} from "./types.js";

export const SERVICE_OPERATION_IDS = Object.freeze({
  system: Object.freeze(["getOpenApi", "ping"] as const),
  auth: Object.freeze([
    "forgotPassword",
    "login",
    "logout",
    "logoutAll",
    "refresh",
    "register",
    "resendVerification",
    "resetPassword",
    "verifyEmail",
  ] as const),
  profile: Object.freeze(["changePassword", "deleteMe", "getMe", "updateMe"] as const),
  sessions: Object.freeze(["getSession", "listSessions", "revokeSession"] as const),
  agency: Object.freeze(["listAgencyClients", "inviteAgencyClient", "revokeAgencyClient"] as const),
  audit: Object.freeze(["listAuditEvents"] as const),
  personalTokens: Object.freeze([
    "createPersonalToken",
    "getPersonalToken",
    "listPersonalTokens",
    "revokePersonalToken",
    "rotatePersonalToken",
    "updatePersonalToken",
  ] as const),
  preferences: Object.freeze([
    "createContentTemplate",
    "deleteContentTemplate",
    "getContentTemplate",
    "getSignatures",
    "listContentTemplates",
    "replaceSignatures",
    "updateContentTemplate",
  ] as const),
  networks: Object.freeze(["getNetwork", "listNetworks"] as const),
  connections: Object.freeze([
    "cancelAccountConnection",
    "confirmAccountConnection",
    "getAccountConnection",
    "startAccountConnection",
  ] as const),
  accounts: Object.freeze(["checkCommentAttachmentCapabilities", "disconnectAccount", "getAccount", "listAccounts", "verifyAccount"] as const),
  groups: Object.freeze([
    "createGroup",
    "deleteGroup",
    "getGroup",
    "listGroups",
    "replaceGroupAccounts",
    "updateGroup",
  ] as const),
  media: Object.freeze([
    "deleteMedia",
    "getMedia",
    "getMediaContent",
    "getSignedMediaContent",
    "listMedia",
    "uploadMedia",
  ] as const),
  posts: Object.freeze([
    "checkPostConstraints",
    "createPostDraft",
    "deletePostDraft",
    "getPost",
    "listPosts",
    "schedulePost",
    "unschedulePost",
    "updatePostDraft",
  ] as const),
  jobs: Object.freeze([
    "deletePostEverywhere",
    "getPublicationJob",
    "listPublicationJobs",
    "publishPost",
    "recoverPostTarget",
    "retryPostTargets",
  ] as const),
  calendar: Object.freeze(["listCalendarEvents", "commitCalendarImport", "updateRssSource", "previewRssSource", "pauseRssSource", "listRssSources", "getRssSource", "deleteRssSource", "createRssSource", "getCalendarReadiness", "previewCalendarImport"] as const),
  projects: Object.freeze(["archiveProject", "attachProjectAsset", "createProject", "getProject", "listProjects", "updateProject"] as const),
  pluginPublications: Object.freeze(["createPluginPublicationDraft", "preflightPluginPublication", "publishPluginPublication", "schedulePluginPublication"] as const),
  mobile: Object.freeze([
    "getMobileActivity",
    "getMobileAudience",
    "getMobileThread",
    "listMobileComments",
    "respondMobileThread",
  ] as const),
  analytics: Object.freeze([
    "getAnalyticsAudience",
    "getAnalyticsAudienceReport",
    "getAnalyticsNetworks",
    "getAnalyticsSummary",
    "getAnalyticsTimeseries",
    "listAnalyticsPosts",
    "listAnalyticsVkPosts",
  ] as const),
  trackingLinks: Object.freeze([
    "archiveTrackingLink",
    "createTrackingLink",
    "disableTrackingLink",
    "getTrackingLink",
    "listTrackingLinks",
  ] as const),
  trackingAnalytics: Object.freeze([
    "getTrackingAnalyticsGeo",
    "getTrackingAnalyticsSummary",
    "getTrackingAnalyticsTimeseries",
    "listTrackingAnalyticsLinks",
    "listTrackingAnalyticsPosts",
    "listTrackingAnalyticsSources",
  ] as const),
  webhooks: Object.freeze([
    "createWebhook",
    "deleteWebhook",
    "getWebhook",
    "getWebhookDelivery",
    "listWebhookDeliveries",
    "listWebhooks",
    "retryWebhookDelivery",
    "rotateWebhookSecret",
    "testWebhook",
    "updateWebhook",
  ] as const),
});

export type OperationMethod<Result = unknown, Options = CallOptions> = <T = Result>(
  options?: Options,
) => Promise<ApiResult<T>>;

// Preserve raw bodies and open JSON payloads while checking the new field on named operations.
type PostCallOptions = Omit<CallOptions, "body"> & {
  readonly body?: Exclude<CallOptions["body"], JsonObject | undefined>
    | (JsonObject & Pick<PostCreateRequest, "vk_photo_layout" | "vk_story" | "vk_message_button" | "comments_disabled_for" | "vk_photo_crops">);
};

type OperationOptions<Id> =
  Id extends "createPostDraft" | "updatePostDraft" | "checkPostConstraints" | "createPluginPublicationDraft"
    ? PostCallOptions
    : CallOptions;

type OperationResponse<Id> =
  Id extends "createPostDraft" | "updatePostDraft" | "getPost" | "createPluginPublicationDraft"
    ? PostResponse
    : Id extends "preflightPluginPublication" ? PublicationPreflightResponse : unknown;

export type BoundService<Ids extends readonly OperationId[]> = Readonly<
  { readonly [Id in Ids[number]]: OperationMethod<OperationResponse<Id>, OperationOptions<Id>> } &
  { readonly operationIds: Ids }
>;

const bindService = <Ids extends readonly OperationId[]>(
  client: VediSMMClient,
  operationIds: Ids,
): BoundService<Ids> => {
  const service = Object.create(null) as Record<string, unknown>;
  for (const operationId of operationIds) {
    Object.defineProperty(service, operationId, {
      enumerable: true,
      value: <T = unknown>(options: CallOptions = {}) => client.call<T>(operationId, options),
      writable: false,
      configurable: false,
    });
  }
  Object.defineProperty(service, "operationIds", {
    enumerable: false,
    value: operationIds,
    writable: false,
    configurable: false,
  });
  return Object.freeze(service) as BoundService<Ids>;
};

export class TrackingLinksService {
  public readonly operationIds = SERVICE_OPERATION_IDS.trackingLinks;
  readonly #client: VediSMMClient;

  public constructor(client: VediSMMClient) {
    this.#client = client;
  }

  public create(
    request: TrackingLinkCreateRequest,
    options: TrackingLinkCreateOptions,
  ): Promise<ApiResult<TrackingLinkResponse>> {
    return this.#client.call("createTrackingLink", {
      ...options,
      body: { destination_url: request.destination_url },
      idempotencyKey: options.idempotencyKey,
    });
  }

  public list(
    query: TrackingLinkListQuery = {},
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingLinkListResponse>> {
    return this.#client.call("listTrackingLinks", { ...options, query: { ...query } });
  }

  public iterate(
    query: TrackingLinkListQuery = {},
    options: ServiceCallOptions = {},
  ): AsyncGenerator<TrackingLink, void, void> {
    return paginate<TrackingLink>(this.#client, "listTrackingLinks", {
      ...options,
      query: { ...query },
    });
  }

  public get(id: number, options: ServiceCallOptions = {}): Promise<ApiResult<TrackingLinkResponse>> {
    return this.#client.call("getTrackingLink", { ...options, path: { id } });
  }

  public disable(id: number, options: TrackingLinkMutationOptions): Promise<ApiResult<TrackingLinkResponse>> {
    return this.#client.call("disableTrackingLink", {
      ...options,
      path: { id },
      ifMatch: options.ifMatch,
    });
  }

  public archive(id: number, options: TrackingLinkMutationOptions): Promise<ApiResult<TrackingLinkResponse>> {
    return this.#client.call("archiveTrackingLink", {
      ...options,
      path: { id },
      ifMatch: options.ifMatch,
    });
  }

}

export class TrackingAnalyticsService {
  public readonly operationIds = SERVICE_OPERATION_IDS.trackingAnalytics;
  readonly #client: VediSMMClient;

  public constructor(client: VediSMMClient) {
    this.#client = client;
  }

  public summary(
    filter: TrackingAnalyticsFilterInput,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsSummaryResponse>> {
    return this.#client.call("getTrackingAnalyticsSummary", { ...options, query: { ...filter } });
  }

  public timeseries(
    filter: TrackingAnalyticsFilterInput,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsTimeseriesResponse>> {
    return this.#client.call("getTrackingAnalyticsTimeseries", { ...options, query: { ...filter } });
  }

  public links(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsLinkListResponse>> {
    return this.#client.call("listTrackingAnalyticsLinks", { ...options, query: { ...query } });
  }

  public iterateLinks(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): AsyncGenerator<TrackingAnalyticsLinkRow, void, void> {
    return paginate<TrackingAnalyticsLinkRow>(this.#client, "listTrackingAnalyticsLinks", {
      ...options,
      query: { ...query },
    });
  }

  public posts(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsPostListResponse>> {
    return this.#client.call("listTrackingAnalyticsPosts", { ...options, query: { ...query } });
  }

  public iteratePosts(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): AsyncGenerator<TrackingAnalyticsPostRow, void, void> {
    return paginate<TrackingAnalyticsPostRow>(this.#client, "listTrackingAnalyticsPosts", {
      ...options,
      query: { ...query },
    });
  }

  public sources(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsSourceListResponse>> {
    return this.#client.call("listTrackingAnalyticsSources", { ...options, query: { ...query } });
  }

  public iterateSources(
    query: TrackingAnalyticsPageQuery,
    options: ServiceCallOptions = {},
  ): AsyncGenerator<TrackingAnalyticsSourceRow, void, void> {
    return paginate<TrackingAnalyticsSourceRow>(this.#client, "listTrackingAnalyticsSources", {
      ...options,
      query: { ...query },
    });
  }

  public geo(
    filter: TrackingAnalyticsFilterInput,
    options: ServiceCallOptions = {},
  ): Promise<ApiResult<TrackingAnalyticsGeoResponse>> {
    return this.#client.call("getTrackingAnalyticsGeo", { ...options, query: { ...filter } });
  }
}

export class VediSMM extends VediSMMClient {
  public readonly system: BoundService<typeof SERVICE_OPERATION_IDS.system>;
  public readonly auth: BoundService<typeof SERVICE_OPERATION_IDS.auth>;
  public readonly profile: BoundService<typeof SERVICE_OPERATION_IDS.profile>;
  public readonly sessions: BoundService<typeof SERVICE_OPERATION_IDS.sessions>;
  public readonly agency: BoundService<typeof SERVICE_OPERATION_IDS.agency>;
  public readonly audit: BoundService<typeof SERVICE_OPERATION_IDS.audit>;
  public readonly personalTokens: BoundService<typeof SERVICE_OPERATION_IDS.personalTokens>;
  public readonly preferences: BoundService<typeof SERVICE_OPERATION_IDS.preferences>;
  public readonly networks: BoundService<typeof SERVICE_OPERATION_IDS.networks>;
  public readonly connections: BoundService<typeof SERVICE_OPERATION_IDS.connections>;
  public readonly accounts: BoundService<typeof SERVICE_OPERATION_IDS.accounts>;
  public readonly groups: BoundService<typeof SERVICE_OPERATION_IDS.groups>;
  public readonly media: BoundService<typeof SERVICE_OPERATION_IDS.media>;
  public readonly posts: BoundService<typeof SERVICE_OPERATION_IDS.posts>;
  public readonly jobs: BoundService<typeof SERVICE_OPERATION_IDS.jobs>;
  public readonly calendar: BoundService<typeof SERVICE_OPERATION_IDS.calendar>;
  public readonly projects: BoundService<typeof SERVICE_OPERATION_IDS.projects>;
  public readonly pluginPublications: BoundService<typeof SERVICE_OPERATION_IDS.pluginPublications>;
  public readonly analytics: BoundService<typeof SERVICE_OPERATION_IDS.analytics>;
  public readonly mobile: BoundService<typeof SERVICE_OPERATION_IDS.mobile>;
  public readonly trackingLinks: TrackingLinksService;
  public readonly trackingAnalytics: TrackingAnalyticsService;
  public readonly webhooks: BoundService<typeof SERVICE_OPERATION_IDS.webhooks>;

  public constructor(options: VediSMMClientOptions = {}) {
    super(options);
    this.system = bindService(this, SERVICE_OPERATION_IDS.system);
    this.auth = bindService(this, SERVICE_OPERATION_IDS.auth);
    this.profile = bindService(this, SERVICE_OPERATION_IDS.profile);
    this.sessions = bindService(this, SERVICE_OPERATION_IDS.sessions);
    this.agency = bindService(this, SERVICE_OPERATION_IDS.agency);
    this.audit = bindService(this, SERVICE_OPERATION_IDS.audit);
    this.personalTokens = bindService(this, SERVICE_OPERATION_IDS.personalTokens);
    this.preferences = bindService(this, SERVICE_OPERATION_IDS.preferences);
    this.networks = bindService(this, SERVICE_OPERATION_IDS.networks);
    this.connections = bindService(this, SERVICE_OPERATION_IDS.connections);
    this.accounts = bindService(this, SERVICE_OPERATION_IDS.accounts);
    this.groups = bindService(this, SERVICE_OPERATION_IDS.groups);
    this.media = bindService(this, SERVICE_OPERATION_IDS.media);
    this.posts = bindService(this, SERVICE_OPERATION_IDS.posts);
    this.jobs = bindService(this, SERVICE_OPERATION_IDS.jobs);
    this.calendar = bindService(this, SERVICE_OPERATION_IDS.calendar);
    this.projects = bindService(this, SERVICE_OPERATION_IDS.projects);
    this.pluginPublications = bindService(this, SERVICE_OPERATION_IDS.pluginPublications);
    this.analytics = bindService(this, SERVICE_OPERATION_IDS.analytics);
    this.mobile = bindService(this, SERVICE_OPERATION_IDS.mobile);
    this.trackingLinks = new TrackingLinksService(this);
    this.trackingAnalytics = new TrackingAnalyticsService(this);
    Object.freeze(this.trackingLinks);
    Object.freeze(this.trackingAnalytics);
    this.webhooks = bindService(this, SERVICE_OPERATION_IDS.webhooks);
  }
}
