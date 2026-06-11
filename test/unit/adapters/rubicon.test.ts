import { RubiconBidder } from '../../../src/adapters/rubicon/index';
import type { RequestData } from '../../../src/adapters/index';

describe('RubiconBidder', () => {
  const bidder = new RubiconBidder(
    'https://exapi-us-east.rubiconproject.com/a/api/exchange.json',
    'test-user',
    'test-pass',
  );

  const baseRequest = {
    id: 'req-1',
    imp: [
      { id: 'imp-1', banner: { w: 300, h: 250 } },
      { id: 'imp-2', banner: { w: 728, h: 90 } },
    ],
  };

  describe('makeRequests', () => {
    it('returns one RequestData per imp (not batched)', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      expect(requests).toHaveLength(2);
    });

    it('each request contains only one imp', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      for (const rd of requests) {
        const body = JSON.parse(rd.body!) as { imp: unknown[] };
        expect(body.imp).toHaveLength(1);
      }
    });

    it('sets Authorization header with Basic base64 credentials', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      const expected = 'Basic ' + Buffer.from('test-user:test-pass').toString('base64');
      expect(requests[0]!.headers?.['Authorization']).toBe(expected);
    });

    it('strips ext and cur from the request body', () => {
      const reqWithExt = { ...baseRequest, ext: { prebid: {} }, cur: ['USD'] };
      const requests = bidder.makeRequests(reqWithExt as any, {});
      const body = JSON.parse(requests[0]!.body!) as Record<string, unknown>;
      expect(body['ext']).toBeUndefined();
      expect(body['cur']).toBeUndefined();
    });

    it('sets Content-Type application/json;charset=utf-8', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      expect(requests[0]!.headers?.['Content-Type']).toBe('application/json;charset=utf-8');
    });

    it('sets Accept: application/json header', () => {
      const requests = bidder.makeRequests(baseRequest as any, {});
      expect(requests[0]!.headers?.['Accept']).toBe('application/json');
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

    it('parses bids from valid response', () => {
      const mockResponse = {
        id: 'resp-1',
        seatbid: [{ bid: [{ id: 'bid-1', impid: 'imp-1', price: 2.0 }] }],
      };
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 200,
        body: JSON.stringify(mockResponse),
      });
      expect(result.response.bids).toHaveLength(1);
      expect(result.response.bids[0]!.bid.price).toBe(2.0);
      expect(result.errors).toHaveLength(0);
    });

    it('returns error when response body is not valid JSON', () => {
      const result = bidder.makeBids(baseRequest as any, {} as RequestData, {
        status: 200,
        body: 'not-json',
      });
      expect(result.errors).toHaveLength(1);
    });

    it('returns empty array when request has no imps', () => {
      const requests = bidder.makeRequests({ ...baseRequest, imp: [] } as any, {});
      expect(requests).toHaveLength(0);
    });
  });
});
