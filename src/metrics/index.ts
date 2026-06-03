export interface RequestLabels {
  source: string;
  requestStatus: string;
  pubID: string;
  cookieFlag?: string;
  requestSize?: number;
}

export interface AdapterLabels {
  adapter: string;
  source: string;
  requestStatus: string;
  pubID: string;
  cookieFlag?: string;
}

export interface ImpLabels {
  bannerImps: boolean;
  videoImps: boolean;
  audioImps: boolean;
  nativeImps: boolean;
}

export interface MetricsEngine {
  recordConnectionAccept(success: boolean): void;
  recordConnectionClose(success: boolean): void;
  recordTMaxTimeout(): void;
  recordRequest(labels: RequestLabels): void;
  recordImps(labels: ImpLabels): void;
  recordRequestTime(labels: RequestLabels, durationMs: number): void;
  recordOverheadTime(overhead: string, durationMs: number): void;
  recordAdapterRequest(labels: AdapterLabels): void;
  recordAdapterConnections(adapter: string, connWasReused: boolean, connWaitMs: number): void;
  recordAdapterPanic(labels: AdapterLabels): void;
  recordAdapterBidReceived(labels: AdapterLabels, bidType: string, hasAdm: boolean): void;
  recordAdapterPrice(labels: AdapterLabels, cpm: number): void;
  recordAdapterTime(labels: AdapterLabels, durationMs: number): void;
  recordCookieSync(status: string): void;
  recordSyncerRequest(key: string, status: string): void;
  recordSetUid(status: string): void;
  recordSyncerSet(key: string, status: string): void;
  recordStoredReqCacheResult(cacheResult: string, inc: number): void;
  recordStoredImpCacheResult(cacheResult: string, inc: number): void;
  recordAccountCacheResult(cacheResult: string, inc: number): void;
  recordPrebidCacheRequestTime(success: boolean, durationMs: number): void;
  recordRequestQueueTime(success: boolean, requestType: string, durationMs: number): void;
  recordTimeoutNotice(success: boolean): void;
  recordAdapterBuyerUIDScrubbed(adapter: string): void;
  recordAdapterGDPRRequestBlocked(adapter: string): void;
  recordDebugRequest(debugEnabled: boolean, pubId: string): void;
  recordStoredResponse(pubId: string): void;
  recordGvlListRequest(): void;
  recordLiveGVLFetch(success: boolean): void;
  recordModuleCalled(labels: { module: string; stage: string }, durationMs: number): void;
  recordModuleFailed(labels: { module: string; stage: string }): void;
  recordModuleSuccessNooped(labels: { module: string; stage: string }): void;
  recordModuleSuccessUpdated(labels: { module: string; stage: string }): void;
  recordModuleSuccessRejected(labels: { module: string; stage: string }): void;
  recordModuleExecutionError(labels: { module: string; stage: string }): void;
  recordModuleTimeout(labels: { module: string; stage: string }): void;
  recordAdapterThrottled(adapter: string): void;
  recordBidValidationCreativeSizeError(adapter: string, account: string): void;
  recordBidValidationCreativeSizeWarn(adapter: string, account: string): void;
  recordBidValidationSecureMarkupError(adapter: string, account: string): void;
  recordBidValidationSecureMarkupWarn(adapter: string, account: string): void;
}

export class NoopMetricsEngine implements MetricsEngine {
  recordConnectionAccept(_success: boolean): void {}
  recordConnectionClose(_success: boolean): void {}
  recordTMaxTimeout(): void {}
  recordRequest(_labels: RequestLabels): void {}
  recordImps(_labels: ImpLabels): void {}
  recordRequestTime(_labels: RequestLabels, _durationMs: number): void {}
  recordOverheadTime(_overhead: string, _durationMs: number): void {}
  recordAdapterRequest(_labels: AdapterLabels): void {}
  recordAdapterConnections(_adapter: string, _connWasReused: boolean, _connWaitMs: number): void {}
  recordAdapterPanic(_labels: AdapterLabels): void {}
  recordAdapterBidReceived(_labels: AdapterLabels, _bidType: string, _hasAdm: boolean): void {}
  recordAdapterPrice(_labels: AdapterLabels, _cpm: number): void {}
  recordAdapterTime(_labels: AdapterLabels, _durationMs: number): void {}
  recordCookieSync(_status: string): void {}
  recordSyncerRequest(_key: string, _status: string): void {}
  recordSetUid(_status: string): void {}
  recordSyncerSet(_key: string, _status: string): void {}
  recordStoredReqCacheResult(_cacheResult: string, _inc: number): void {}
  recordStoredImpCacheResult(_cacheResult: string, _inc: number): void {}
  recordAccountCacheResult(_cacheResult: string, _inc: number): void {}
  recordPrebidCacheRequestTime(_success: boolean, _durationMs: number): void {}
  recordRequestQueueTime(_success: boolean, _requestType: string, _durationMs: number): void {}
  recordTimeoutNotice(_success: boolean): void {}
  recordAdapterBuyerUIDScrubbed(_adapter: string): void {}
  recordAdapterGDPRRequestBlocked(_adapter: string): void {}
  recordDebugRequest(_debugEnabled: boolean, _pubId: string): void {}
  recordStoredResponse(_pubId: string): void {}
  recordGvlListRequest(): void {}
  recordLiveGVLFetch(_success: boolean): void {}
  recordModuleCalled(_labels: { module: string; stage: string }, _durationMs: number): void {}
  recordModuleFailed(_labels: { module: string; stage: string }): void {}
  recordModuleSuccessNooped(_labels: { module: string; stage: string }): void {}
  recordModuleSuccessUpdated(_labels: { module: string; stage: string }): void {}
  recordModuleSuccessRejected(_labels: { module: string; stage: string }): void {}
  recordModuleExecutionError(_labels: { module: string; stage: string }): void {}
  recordModuleTimeout(_labels: { module: string; stage: string }): void {}
  recordAdapterThrottled(_adapter: string): void {}
  recordBidValidationCreativeSizeError(_adapter: string, _account: string): void {}
  recordBidValidationCreativeSizeWarn(_adapter: string, _account: string): void {}
  recordBidValidationSecureMarkupError(_adapter: string, _account: string): void {}
  recordBidValidationSecureMarkupWarn(_adapter: string, _account: string): void {}
}
