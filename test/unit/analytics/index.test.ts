import { NoopRunner } from '../../../src/analytics/index';
import type { Runner, AuctionObject } from '../../../src/analytics/index';

describe('analytics', () => {
  it('NoopRunner satisfies Runner interface', () => {
    const runner: Runner = new NoopRunner();
    expect(runner).toBeDefined();
  });

  it('NoopRunner methods are callable without throwing', () => {
    const runner = new NoopRunner();
    const auctionObj: AuctionObject = { status: 200, errors: [], startTime: new Date() };
    expect(() => runner.logAuctionObject(auctionObj)).not.toThrow();
    expect(() => runner.logCookieSyncObject({ status: 200, errors: [], bidderStatus: [] })).not.toThrow();
    expect(() => runner.logSetUIDObject({ status: 200, bidder: 'appnexus', uid: 'abc', errors: [], success: true })).not.toThrow();
    expect(() => runner.logAmpObject({ status: 200, errors: [], startTime: new Date() })).not.toThrow();
    expect(() => runner.logVideoObject({ status: 200, errors: [], startTime: new Date() })).not.toThrow();
    expect(() => runner.shutdown()).not.toThrow();
  });
});
