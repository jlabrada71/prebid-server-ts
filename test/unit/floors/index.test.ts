import { NoopFloorFetcher } from '../../../src/floors/index';
import type { FloorFetcher } from '../../../src/floors/index';

describe('floors', () => {
  it('NoopFloorFetcher satisfies FloorFetcher interface', () => {
    const fetcher: FloorFetcher = new NoopFloorFetcher();
    expect(fetcher).toBeDefined();
  });

  it('fetch() returns null rules', () => {
    const fetcher = new NoopFloorFetcher();
    const result = fetcher.fetch({ enabled: false });
    expect(result.rules).toBeNull();
    expect(result.fetchStatus).toBe('none');
  });

  it('stop() does not throw', () => {
    expect(() => new NoopFloorFetcher().stop()).not.toThrow();
  });
});
