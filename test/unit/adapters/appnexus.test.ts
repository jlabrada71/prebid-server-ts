import { AppnexusBidder } from '../../../src/adapters/appnexus/index';
import type { RequestData } from '../../../src/adapters/index';

describe('AppnexusBidder', () => {
  const bidder = new AppnexusBidder();

  const baseRequest = {
    id: 'req-1',
    imp: [
      {
        id: 'imp-1',
        banner: { w: 300, h: 250 },
        ext: { prebid: { bidder: { appnexus: { placementId: 1 } } } },
      },
    ],
  };

  describe('makeRequests', () => {
    it('returns one RequestData for a single imp', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      expect(requests).toHaveLength(1);
      expect(requests[0]!.method).toBe('POST');
      expect(requests[0]!.uri).toBe('http://ib.adnxs.com/openrtb2');
      expect(requests[0]!.headers?.['Content-Type']).toBe('application/json');
    });

    it('batches 11 imps into 2 requests (10 + 1)', () => {
      const manyImps = Array.from({ length: 11 }, (_, i) => ({
        id: `imp-${i}`,
        banner: { w: 300, h: 250 },
        ext: { prebid: { bidder: { appnexus: { placementId: i + 1 } } } },
      }));
      const requests = bidder.makeRequests({ ...baseRequest, imp: manyImps } as any, {});
      expect(requests).toHaveLength(2);
      const body0 = JSON.parse(requests[0]!.body!) as { imp: unknown[] };
      expect(body0.imp).toHaveLength(10);
      const body1 = JSON.parse(requests[1]!.body!) as { imp: unknown[] };
      expect(body1.imp).toHaveLength(1);
    });

    it('appends ?member_id=X when member param is present', () => {
      const req = {
        ...baseRequest,
        imp: [
          {
            id: 'imp-1',
            banner: { w: 300, h: 250 },
            ext: { prebid: { bidder: { appnexus: { placementId: 1, member: '123' } } } },
          },
        ],
      };
      const requests = bidder.makeRequests(req as any, {});
      expect(requests[0]!.uri).toBe('http://ib.adnxs.com/openrtb2?member_id=123');
    });

    it('returns empty array when request has no imps', () => {
      const requests = bidder.makeRequests({ ...baseRequest, imp: [] } as any, {});
      expect(requests).toHaveLength(0);
    });

    it('body contains the imp array for a single batch', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      const body = JSON.parse(requests[0]!.body!) as { imp: unknown[] };
      expect(body.imp).toHaveLength(1);
    });
  });

  describe('makeBids', () => {
    it('returns empty BidderResponse for status 204', () => {
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 204,
        body: '',
      });
      expect(result.response.bids).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('returns error for status 400', () => {
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 400,
        body: 'bad request',
      });
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]!.message).toContain('400');
    });

    it('returns error for status 500', () => {
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 500,
        body: 'server error',
      });
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]!.message).toContain('500');
    });

    it('parses bids from valid response', () => {
      const mockResponse = {
        id: 'resp-1',
        seatbid: [{ bid: [{ id: 'bid-1', impid: 'imp-1', price: 1.5 }] }],
      };
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 200,
        body: JSON.stringify(mockResponse),
      });
      expect(result.response.bids).toHaveLength(1);
      expect(result.response.bids[0]!.bid.price).toBe(1.5);
      expect(result.errors).toHaveLength(0);
    });

    it('returns error when response body is not valid JSON', () => {
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 200,
        body: 'not-json',
      });
      expect(result.errors).toHaveLength(1);
    });

    it('detects video bid type from ext.prebid.type', () => {
      const mockResponse = {
        id: 'resp-1',
        seatbid: [
          {
            bid: [
              {
                id: 'bid-1',
                impid: 'imp-1',
                price: 2.0,
                ext: { prebid: { type: 'video' } },
              },
            ],
          },
        ],
      };
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 200,
        body: JSON.stringify(mockResponse),
      });
      expect(result.response.bids[0]!.bidType).toBe('video');
    });
  });
});
