export class NotFoundError extends Error {
  constructor(id: string, dataType: string) {
    super(`Stored ${dataType} with ID="${id}" not found.`);
    this.name = 'NotFoundError';
  }
}

export interface FetchRequestsResult {
  requestData: Record<string, string>;
  impData: Record<string, string>;
  errors: Error[];
}

export interface FetchResponsesResult {
  data: Record<string, string>;
  errors: Error[];
}

export interface Fetcher {
  fetchRequests(requestIDs: string[], impIDs: string[]): Promise<FetchRequestsResult>;
  fetchResponses(ids: string[]): Promise<FetchResponsesResult>;
}

export interface AccountFetcher {
  fetchAccount(accountDefaultJSON: string, accountID: string): Promise<{ data: string | null; errors: Error[] }>;
}

export interface CategoryFetcher {
  fetchCategories(primaryAdServer: string, publisherId: string, iabCategory: string): Promise<string>;
}

export class InMemoryFetcher implements Fetcher {
  constructor(
    private readonly requests: Record<string, unknown>,
    private readonly imps: Record<string, unknown>,
    private readonly responses: Record<string, unknown>,
  ) {}

  async fetchRequests(requestIDs: string[], impIDs: string[]): Promise<FetchRequestsResult> {
    const requestData: Record<string, string> = {};
    const impData: Record<string, string> = {};
    const errors: Error[] = [];
    for (const id of requestIDs) {
      if (id in this.requests) requestData[id] = JSON.stringify(this.requests[id]);
      else errors.push(new NotFoundError(id, 'Request'));
    }
    for (const id of impIDs) {
      if (id in this.imps) impData[id] = JSON.stringify(this.imps[id]);
      else errors.push(new NotFoundError(id, 'Imp'));
    }
    return { requestData, impData, errors };
  }

  async fetchResponses(ids: string[]): Promise<FetchResponsesResult> {
    const data: Record<string, string> = {};
    const errors: Error[] = [];
    for (const id of ids) {
      if (id in this.responses) data[id] = JSON.stringify(this.responses[id]);
      else errors.push(new NotFoundError(id, 'Response'));
    }
    return { data, errors };
  }
}
