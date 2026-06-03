import { NoopMetricsEngine } from '../../../src/metrics/index';
import type { MetricsEngine } from '../../../src/metrics/index';

describe('MetricsEngine', () => {
  it('NoopMetricsEngine satisfies the MetricsEngine interface', () => {
    const engine: MetricsEngine = new NoopMetricsEngine();
    expect(engine).toBeDefined();
  });

  it('all methods on NoopMetricsEngine are callable without throwing', () => {
    const engine = new NoopMetricsEngine();
    expect(() => engine.recordRequest({ source: 'web', requestStatus: 'ok', pubID: '' })).not.toThrow();
    expect(() => engine.recordImps({ bannerImps: true, videoImps: false, audioImps: false, nativeImps: false })).not.toThrow();
    expect(() => engine.recordAdapterRequest({ adapter: 'appnexus', source: 'web', requestStatus: 'ok', pubID: '' })).not.toThrow();
    expect(() => engine.recordAdapterBidReceived({ adapter: 'appnexus', source: 'web', requestStatus: 'ok', pubID: '' }, 'banner', true)).not.toThrow();
    expect(() => engine.recordCookieSync('ok')).not.toThrow();
    expect(() => engine.recordSetUid('ok')).not.toThrow();
    expect(() => engine.recordPrebidCacheRequestTime(true, 100)).not.toThrow();
  });
});
