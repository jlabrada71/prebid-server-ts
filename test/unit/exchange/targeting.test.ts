import { TargetData, TargetingKey, makeHbSize } from '../../../src/exchange/targeting';
import { medGranularity } from '../../../src/exchange/price_granularity';
import type { PbsOrtbBid } from '../../../src/exchange/entities/index';
import type { OrtbBid } from '../../../src/openrtb_ext/openrtb';

const makeBid = (price: number, w?: number, h?: number, dealid?: string): PbsOrtbBid => ({
  bid: { id: 'b1', impid: 'imp1', price, w, h, dealid } as OrtbBid,
  bidType: 'banner',
  dealPriority: 0,
  dealTierSatisfied: false,
  generatedBidID: '',
  originalBidCPM: price,
  originalBidCur: 'USD',
  targetBidderCode: '',
  adapterCode: 'appnexus',
});

describe('TargetData', () => {
  const td = new TargetData({
    priceGranularity: medGranularity,
    includeWinners: true,
    includeBidderKeys: true,
    includeFormat: false,
    prefix: 'hb',
  });

  it('sets hb_pb key for winner', () => {
    const keys = td.buildTargetingKeys(makeBid(1.56), 'appnexus', true);
    expect(keys['hb_pb']).toBe('1.50');
  });

  it('sets hb_bidder key for winner', () => {
    const keys = td.buildTargetingKeys(makeBid(1.0), 'appnexus', true);
    expect(keys['hb_bidder']).toBe('appnexus');
  });

  it('sets bidder-scoped hb_pb_appnexus for non-winner', () => {
    const keys = td.buildTargetingKeys(makeBid(2.0), 'appnexus', false);
    expect(keys['hb_pb_appnexus']).toBe('2.00');
    expect(keys['hb_pb']).toBeUndefined();
  });

  it('sets hb_size for bids with dimensions', () => {
    const keys = td.buildTargetingKeys(makeBid(1.0, 300, 250), 'appnexus', true);
    expect(keys['hb_size']).toBe('300x250');
  });

  it('sets hb_deal for bids with a deal ID', () => {
    const keys = td.buildTargetingKeys(makeBid(1.0, undefined, undefined, 'deal-123'), 'appnexus', true);
    expect(keys['hb_deal']).toBe('deal-123');
  });
});

describe('TargetingKey', () => {
  it('has expected key constants', () => {
    expect(TargetingKey.Pb).toBe('hb_pb');
    expect(TargetingKey.Bidder).toBe('hb_bidder');
    expect(TargetingKey.Size).toBe('hb_size');
    expect(TargetingKey.Deal).toBe('hb_deal');
  });
});

describe('makeHbSize', () => {
  it('returns WxH string for valid dimensions', () => {
    expect(makeHbSize(300, 250)).toBe('300x250');
  });

  it('returns empty string when dimensions are absent', () => {
    expect(makeHbSize(undefined, undefined)).toBe('');
  });
});
