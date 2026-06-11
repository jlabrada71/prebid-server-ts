import { createExchange } from '../../../src/exchange/exchange';
import type { AuctionRequest, DebugLog } from '../../../src/exchange/exchange';
import type { AdaptedBidder, BidderRequest, BidRequestOptions } from '../../../src/exchange/bidder';
import type { PbsOrtbSeatBid } from '../../../src/exchange/entities/index';
import type { Conversions } from '../../../src/currency/index';
import { NoopMetricsEngine } from '../../../src/metrics/index';
import { medGranularity } from '../../../src/exchange/price_granularity';

const makeMinimalRequest = (overrides: Partial<AuctionRequest> = {}): AuctionRequest => ({
  bidRequest: { id: 'req-1', imp: [{ id: 'imp-1', banner: { w: 300, h: 250 } }] },
  bidders: [],
  startTime: new Date(),
  account: { id: 'pub-1' },
  ...overrides,
});

const makeDebugLog = (): DebugLog => ({
  enabled: false,
  data: { request: '', response: '' },
});

describe('createExchange / holdAuction', () => {
  const exchange = createExchange({
    metricsEngine: new NoopMetricsEngine(),
    externalURL: 'https://prebid.example.com',
  });

  it('returns an empty response when bidder list is empty', async () => {
    const resp = await exchange.holdAuction(makeMinimalRequest({ bidders: [] }), makeDebugLog());
    expect(resp.bidResponse.id).toBe('req-1');
    expect(resp.bidResponse.seatbid ?? []).toHaveLength(0);
  });

  it('includes seat bids from a mock bidder', async () => {
    const mockBidder: AdaptedBidder = {
      async requestBid(req: BidderRequest, _c: Conversions, _o: BidRequestOptions, _s: AbortSignal) {
        const seatBid: PbsOrtbSeatBid = {
          bids: [{
            bid: { id: 'bid-1', impid: 'imp-1', price: 1.5 } as any,
            bidType: 'banner',
            dealPriority: 0,
            dealTierSatisfied: false,
            generatedBidID: '',
            originalBidCPM: 1.5,
            originalBidCur: 'USD',
            targetBidderCode: '',
            adapterCode: req.bidderName,
          }],
          currency: 'USD',
          httpCalls: [],
          seat: req.bidderName,
        };
        return { seatBids: [seatBid], errors: [] };
      },
    };

    const req = makeMinimalRequest({
      bidders: [{ bidderName: 'appnexus', bidderCoreName: 'appnexus', adaptedBidder: mockBidder }],
    });
    const resp = await exchange.holdAuction(req, makeDebugLog());
    expect(resp.bidResponse.seatbid).toHaveLength(1);
    expect(resp.bidResponse.seatbid?.[0]?.seat).toBe('appnexus');
    expect(resp.bidResponse.seatbid?.[0]?.bid).toHaveLength(1);
  });

  it('applies tmax timeout — slow bidder returns empty seat', async () => {
    const slowBidder: AdaptedBidder = {
      async requestBid(_req: BidderRequest, _c: Conversions, _o: BidRequestOptions, signal: AbortSignal) {
        await new Promise<void>((resolve, reject) => {
          const t = setTimeout(resolve, 5000);
          signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('aborted')); });
        });
        return { seatBids: [], errors: [] };
      },
    };

    const req = makeMinimalRequest({
      bidRequest: { id: 'req-1', imp: [{ id: 'imp-1' }], tmax: 50 },
      bidders: [{ bidderName: 'slow', bidderCoreName: 'slow', adaptedBidder: slowBidder }],
    });

    const start = Date.now();
    const resp = await exchange.holdAuction(req, makeDebugLog());
    expect(Date.now() - start).toBeLessThan(500);
    expect(resp.bidResponse.seatbid ?? []).toHaveLength(0);
  });

  it('records errors from bidders in response', async () => {
    const errorBidder: AdaptedBidder = {
      async requestBid() {
        return { seatBids: [], errors: [new Error('adapter exploded')] };
      },
    };

    const req = makeMinimalRequest({
      bidders: [{ bidderName: 'broken', bidderCoreName: 'broken', adaptedBidder: errorBidder }],
    });
    const resp = await exchange.holdAuction(req, makeDebugLog());
    expect(resp.errors).toHaveLength(1);
  });

  it('applies price granularity targeting when configured', async () => {
    const biddingBidder: AdaptedBidder = {
      async requestBid(req: BidderRequest, _c: Conversions, _o: BidRequestOptions, _s: AbortSignal) {
        return {
          seatBids: [{
            bids: [{
              bid: { id: 'b1', impid: 'imp-1', price: 2.35, w: 300, h: 250 } as any,
              bidType: 'banner',
              dealPriority: 0,
              dealTierSatisfied: false,
              generatedBidID: '',
              originalBidCPM: 2.35,
              originalBidCur: 'USD',
              targetBidderCode: '',
              adapterCode: req.bidderName,
            }],
            currency: 'USD',
            httpCalls: [],
            seat: req.bidderName,
          }],
          errors: [],
        };
      },
    };

    const req = makeMinimalRequest({
      bidders: [{ bidderName: 'appnexus', bidderCoreName: 'appnexus', adaptedBidder: biddingBidder }],
      targeting: {
        priceGranularity: medGranularity,
        includeWinners: true,
        includeBidderKeys: true,
        includeFormat: false,
        prefix: 'hb',
      },
    });
    const resp = await exchange.holdAuction(req, makeDebugLog());
    const bid = resp.bidResponse.seatbid?.[0]?.bid[0];
    expect(bid).toBeDefined();
    const ext = bid?.ext as any;
    expect(ext?.prebid?.targeting?.['hb_pb']).toBe('2.30');
  });
});

describe('EXCH-04: ext.errors populated from rejected bidder', () => {
  it('includes error message in AuctionResponse.errors when a bidder promise rejects', async () => {
    const rejectingBidder: AdaptedBidder = {
      async requestBid(_req: BidderRequest, _c: Conversions, _o: BidRequestOptions, _s: AbortSignal) {
        return Promise.reject(new Error('bidder failure'));
      },
    };

    const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });
    const result = await exchange.holdAuction(
      makeMinimalRequest({
        bidRequest: { id: 'exch-04-test', imp: [{ id: 'imp-1', banner: { w: 300, h: 250 } }] },
        bidders: [{ bidderName: 'failing-bidder', bidderCoreName: 'failing-bidder', adaptedBidder: rejectingBidder }],
      }),
      makeDebugLog(),
    );

    // EXCH-04: errors from rejected bidders must appear in AuctionResponse.errors
    expect(result.errors).toBeDefined();
    expect(Array.isArray(result.errors)).toBe(true);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some((e) => e.message.includes('bidder failure'))).toBe(true);
  });
});
