import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { HttpAdaptedBidder } from '../../../src/exchange/bidder';
import { AppnexusBidder } from '../../../src/adapters/appnexus/index';

// Construct a fresh msw server for this test file (independent from test/mocks/node.ts singleton)
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('HttpAdaptedBidder — msw HTTP-layer interception (TOOL-03)', () => {
  it('msw intercepts the got POST to the appnexus endpoint and requestBid returns without network error', async () => {
    // Register msw handler for the appnexus endpoint
    server.use(
      http.post('http://ib.adnxs.com/openrtb2', () =>
        HttpResponse.json({ id: 'r1', seatbid: [] }),
      ),
    );

    const httpBidder = new HttpAdaptedBidder(
      new AppnexusBidder(),
      'http://ib.adnxs.com/openrtb2',
    );

    const bidderRequest = {
      bidderName: 'appnexus',
      bidderCoreName: 'appnexus',
      isRequestAlias: false,
      bidRequest: {
        id: 'tool-03-test',
        imp: [
          {
            id: 'imp-1',
            banner: { w: 300, h: 250 },
            ext: { prebid: { bidder: { appnexus: { placementId: 1 } } } },
          },
        ],
      },
    };

    const abortController = new AbortController();

    const result = await httpBidder.requestBid(
      bidderRequest as any,
      {} as any, // conversions — not used in this path
      {} as any, // opts — not used in this path
      abortController.signal,
    );

    // msw intercepted the got POST — no real network call was made.
    // The appnexus response has an empty seatbid array, so seatBids.length === 0.
    // The critical assertion is that requestBid completed without throwing — confirming
    // msw interception worked end-to-end through got v14.
    expect(Array.isArray(result.seatBids)).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
