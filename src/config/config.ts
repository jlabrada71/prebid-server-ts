import { z } from 'zod';

const DialerSchema = z.object({
  timeoutSeconds: z.number().int().default(5),
  keepAliveSeconds: z.number().int().default(60),
}).default({});

const HTTPClientSchema = z.object({
  maxConnsPerHost: z.number().int().default(0),
  maxIdleConns: z.number().int().default(100),
  maxIdleConnsPerHost: z.number().int().default(2),
  idleConnTimeoutSeconds: z.number().int().default(60),
  tlsHandshakeTimeoutSeconds: z.number().int().default(10),
  expectContinueTimeoutSeconds: z.number().int().default(1),
  dialer: DialerSchema,
}).default({});

const AuctionTimeoutsSchema = z.object({
  default: z.number().int().default(0),
  max: z.number().int().default(0),
}).default({});

const CacheSchema = z.object({
  scheme: z.string().default(''),
  host: z.string().default(''),
  path: z.string().default(''),
  query: z.string().default(''),
}).default({});

const ExternalCacheSchema = z.object({
  scheme: z.string().default(''),
  host: z.string().default(''),
  path: z.string().default(''),
  urlSuffix: z.string().default(''),
}).default({});

const CurrencyConverterSchema = z.object({
  fetchUrl: z.string().default('https://cdn.jsdelivr.net/gh/prebid/currency-file@1/latest.json'),
  fetchIntervalSeconds: z.number().int().default(1800),
  fetchTimeoutMilliseconds: z.number().int().default(1000),
  staleRatesSeconds: z.number().int().default(0),
}).default({});

const GDPRSchema = z.object({
  enabled: z.boolean().default(true),
  hostVendorID: z.number().int().default(0),
  defaultValue: z.string().default(''),
  sendTimeout: z.number().int().default(0),
  nonStandardPublishers: z.array(z.string()).default([]),
  tcf2: z.object({
    enabled: z.boolean().default(true),
  }).default({}),
}).default({});

const HostCookieSchema = z.object({
  cookieName: z.string().default('uids'),
  family: z.string().default(''),
  domain: z.string().default(''),
  optOutCookie: z.object({
    name: z.string().default(''),
    value: z.string().default(''),
  }).default({}),
  optOutUrl: z.string().default(''),
  optInUrl: z.string().default(''),
  ttlDays: z.number().int().default(90),
  maxCookieSizeBytes: z.number().int().default(0),
}).default({});

const UserSyncSchema = z.object({
  cooperativeSync: z.object({
    enabled: z.boolean().default(false),
    priorityGroups: z.array(z.array(z.string())).default([]),
  }).default({}),
  externalUrl: z.string().default(''),
  redirectUrl: z.string().default(''),
  iframeUrl: z.string().default(''),
  timeout: z.number().int().default(1000),
  defaultMaxRedirects: z.number().int().default(0),
  priorityGroups: z.array(z.array(z.string())).default([]),
}).default({});

const StoredRequestsSchema = z.object({
  filesystem: z.object({
    enabled: z.boolean().default(false),
    directoryPath: z.string().default('./stored_requests/data'),
  }).default({}),
  inMemoryCache: z.object({
    type: z.string().default('none'),
    requestCacheSize: z.number().int().default(0),
    impCacheSize: z.number().int().default(0),
    respCacheSize: z.number().int().default(0),
  }).default({}),
}).default({});

const VTrackSchema = z.object({
  enabled: z.boolean().default(true),
  allowUnknownBidder: z.boolean().default(true),
}).default({});

const EventSchema = z.object({
  timeout: z.number().int().default(1000),
}).default({});

const MetricsSchema = z.object({
  influxdb: z.object({
    host: z.string().default(''),
    port: z.number().int().default(8089),
    database: z.string().default(''),
    username: z.string().default(''),
    password: z.string().default(''),
    enabled: z.boolean().default(false),
  }).default({}),
  prometheus: z.object({
    port: z.number().int().default(0),
    namespace: z.string().default(''),
    subsystem: z.string().default(''),
    timeoutMilliseconds: z.number().int().default(10000),
  }).default({}),
}).default({});

const HooksSchema = z.object({
  enabled: z.boolean().default(false),
  modules: z.record(z.record(z.unknown())).default({}),
}).default({});

const PriceFloorsSchema = z.object({
  enabled: z.boolean().default(false),
}).default({});

const DefReqConfigSchema = z.object({
  type: z.string().default(''),
  fileSystem: z.object({
    fileName: z.string().default(''),
    directoryPath: z.string().default(''),
  }).default({}),
}).default({});

const TmaxAdjustmentsSchema = z.object({
  enabled: z.boolean().default(false),
  bidderResponseDurationMin: z.number().int().default(0),
  bidderNetworkLatencyBuffer: z.number().int().default(0),
  pBSResponsePreparationDuration: z.number().int().default(0),
}).default({});

export const ConfigurationSchema = z.object({
  externalUrl: z.string().default(''),
  host: z.string().default(''),
  port: z.number().int().default(8000),
  adminPort: z.number().int().default(6060),
  statusResponse: z.string().default(''),
  maxRequestSize: z.number().int().min(0, 'maxRequestSize must be >= 0').default(0),
  ampTimeoutAdjustmentMs: z.number().int().default(0),
  autoGenSourceTID: z.boolean().default(true),
  generateBidID: z.boolean().default(false),
  generateRequestID: z.boolean().default(false),
  videoStoredRequestRequired: z.boolean().default(false),
  accountRequired: z.boolean().default(false),
  storedRequestsTimeoutMs: z.number().int().default(50),
  recaptchaSecret: z.string().default(''),
  datacenter: z.string().default(''),
  blockedApps: z.array(z.string()).default([]),
  client: HTTPClientSchema,
  cacheClient: HTTPClientSchema,
  auctionTimeouts: AuctionTimeoutsSchema,
  tmaxAdjustments: TmaxAdjustmentsSchema,
  cacheUrl: CacheSchema,
  extCacheUrl: ExternalCacheSchema,
  currencyConverter: CurrencyConverterSchema,
  gdpr: GDPRSchema,
  hostCookie: HostCookieSchema,
  userSync: UserSyncSchema,
  storedRequests: StoredRequestsSchema,
  storedRequestsAmp: StoredRequestsSchema,
  storedVideo: StoredRequestsSchema,
  storedResponses: StoredRequestsSchema,
  categoryMapping: StoredRequestsSchema,
  accounts: StoredRequestsSchema,
  vtrack: VTrackSchema,
  event: EventSchema,
  metrics: MetricsSchema,
  hooks: HooksSchema,
  priceFloors: PriceFloorsSchema,
  defReqConfig: DefReqConfigSchema,
});

export type Configuration = z.infer<typeof ConfigurationSchema>;
