export interface AuctionObject {
  status: number;
  errors: Error[];
  startTime: Date;
  response?: unknown;
  account?: unknown;
}

export interface AmpObject {
  status: number;
  errors: Error[];
  startTime: Date;
  auctionResponse?: unknown;
  ampTargetingValues?: Record<string, string>;
  origin?: string;
}

export interface VideoObject {
  status: number;
  errors: Error[];
  startTime: Date;
  response?: unknown;
}

export interface SetUIDObject {
  status: number;
  bidder: string;
  uid: string;
  errors: Error[];
  success: boolean;
}

export interface CookieSyncBidder {
  bidderCode: string;
  noCookie: boolean;
  usersync?: { url: string; type: string };
}

export interface CookieSyncObject {
  status: number;
  errors: Error[];
  bidderStatus: CookieSyncBidder[];
}

export interface NotificationEvent {
  request?: unknown;
  account?: unknown;
}

export interface Runner {
  logAuctionObject(obj: AuctionObject): void;
  logAmpObject(obj: AmpObject): void;
  logVideoObject(obj: VideoObject): void;
  logSetUIDObject(obj: SetUIDObject): void;
  logCookieSyncObject(obj: CookieSyncObject): void;
  logNotificationEventObject(obj: NotificationEvent): void;
  shutdown(): void;
}

export class NoopRunner implements Runner {
  logAuctionObject(_obj: AuctionObject): void {}
  logAmpObject(_obj: AmpObject): void {}
  logVideoObject(_obj: VideoObject): void {}
  logSetUIDObject(_obj: SetUIDObject): void {}
  logCookieSyncObject(_obj: CookieSyncObject): void {}
  logNotificationEventObject(_obj: NotificationEvent): void {}
  shutdown(): void {}
}
