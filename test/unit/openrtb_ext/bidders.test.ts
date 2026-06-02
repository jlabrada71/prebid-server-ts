import {
  coreBidderNames,
  normalizeBidderName,
  buildBidderMap,
  BidderReserved,
} from '../../../src/openrtb_ext/bidders';

describe('openrtb_ext/bidders', () => {
  it('coreBidderNames contains known bidders', () => {
    expect(coreBidderNames).toContain('appnexus');
    expect(coreBidderNames).toContain('rubicon');
    expect(coreBidderNames).toContain('33across');
  });

  it('has more than 260 core bidders', () => {
    expect(coreBidderNames.length).toBeGreaterThan(260);
  });

  it('normalizeBidderName lowercases and trims', () => {
    expect(normalizeBidderName('AppNexus')).toBe('appnexus');
    expect(normalizeBidderName('  rubicon  ')).toBe('rubicon');
  });

  it('normalizeBidderName returns null for unknown bidders', () => {
    expect(normalizeBidderName('notabidder_xyz_fake')).toBeNull();
  });

  it('normalizeBidderName resolves reserved names', () => {
    expect(normalizeBidderName('prebid')).toBe(BidderReserved.Prebid);
  });

  it('buildBidderMap keys match core bidder names', () => {
    const map = buildBidderMap();
    expect(map.get('appnexus')).toBe('appnexus');
    expect(map.get('rubicon')).toBe('rubicon');
  });
});
