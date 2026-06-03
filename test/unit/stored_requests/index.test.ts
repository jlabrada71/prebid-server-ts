import { InMemoryFetcher, NotFoundError } from '../../../src/stored_requests/index';
import type { Fetcher } from '../../../src/stored_requests/index';

describe('stored_requests', () => {
  const fetcher = new InMemoryFetcher(
    { 'req-1': { id: 'req-1', imp: [] } },
    { 'imp-1': { id: 'imp-1' } },
    { 'resp-1': { id: 'resp-1' } },
  );

  it('satisfies Fetcher interface', () => {
    const f: Fetcher = fetcher;
    expect(f).toBeDefined();
  });

  it('fetchRequests returns known request and imp data', async () => {
    const { requestData, impData, errors } = await fetcher.fetchRequests(['req-1'], ['imp-1']);
    expect(errors).toHaveLength(0);
    expect(JSON.parse(requestData['req-1'] ?? 'null')).toEqual({ id: 'req-1', imp: [] });
    expect(JSON.parse(impData['imp-1'] ?? 'null')).toEqual({ id: 'imp-1' });
  });

  it('fetchRequests returns NotFoundError for unknown request ID', async () => {
    const { errors } = await fetcher.fetchRequests(['unknown-id'], []);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(NotFoundError);
  });

  it('fetchResponses returns known stored response', async () => {
    const { data, errors } = await fetcher.fetchResponses(['resp-1']);
    expect(errors).toHaveLength(0);
    expect(JSON.parse(data['resp-1'] ?? 'null')).toEqual({ id: 'resp-1' });
  });

  it('fetchResponses returns NotFoundError for unknown ID', async () => {
    const { errors } = await fetcher.fetchResponses(['missing']);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(NotFoundError);
  });
});
