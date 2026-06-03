export interface PriceFloorRules {
  floorMin?: number;
  floorMinCur?: string;
  data?: unknown;
}

export interface FloorFetchResult {
  rules: PriceFloorRules | null;
  fetchStatus: string;
}

export interface FloorFetchConfig {
  enabled: boolean;
  fetchUrl?: string;
  timeoutMs?: number;
}

export interface FloorFetcher {
  fetch(config: FloorFetchConfig): FloorFetchResult;
  stop(): void;
}

export class NoopFloorFetcher implements FloorFetcher {
  fetch(_config: FloorFetchConfig): FloorFetchResult {
    return { rules: null, fetchStatus: 'none' };
  }
  stop(): void {}
}
