import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createExchange } from '../../../src/exchange/exchange.js';
import { NoopMetricsEngine } from '../../../src/metrics/index.js';
import type { AdaptedBidder, BidderRequest, BidRequestOptions } from '../../../src/exchange/bidder.js';
import type { Conversions } from '../../../src/currency/index.js';
import type { PbsOrtbSeatBid } from '../../../src/exchange/entities/index.js';

const FIXTURE_DIR = '/mnt/data/sources/advertizing-solutions/prebid-server/prebid-server-go/exchange/exchangetest';

// Fixture schema (partial — only fields we use)
// Go fixture pbsBids use "ortbBid" not "bid"
interface ExchangeSpec {
  incomingRequest: {
    ortbRequest: Record<string, unknown>;
  };
  outgoingRequests: Record<string, {
    mockResponse?: {
      pbsSeatBids?: Array<{
        seat: string;
        currency?: string;
        pbsBids?: Array<{ ortbBid: Record<string, unknown>; bidType?: string }>;
      }>;
    };
  }>;
  response: {
    bids: { id: string; seatbid?: unknown[] };
  };
}

function makeMockBidder(
  pbsSeatBids: NonNullable<NonNullable<ExchangeSpec['outgoingRequests'][string]['mockResponse']>['pbsSeatBids']>,
): AdaptedBidder {
  return {
    async requestBid(
      _req: BidderRequest,
      _c: Conversions,
      _o: BidRequestOptions,
      _s: AbortSignal,
    ): Promise<{ seatBids: PbsOrtbSeatBid[]; errors: Error[] }> {
      const seatBids: PbsOrtbSeatBid[] = pbsSeatBids.map((psb) => ({
        seat: psb.seat,
        currency: psb.currency ?? 'USD',
        httpCalls: [],
        bids: (psb.pbsBids ?? []).map((pb) => ({
          bid: pb.ortbBid as any,
          bidType: (pb.bidType ?? 'banner') as any,
          dealPriority: 0,
          dealTierSatisfied: false,
          generatedBidID: '',
          originalBidCPM: typeof pb.ortbBid['price'] === 'number' ? pb.ortbBid['price'] : 0,
          originalBidCur: 'USD',
          targetBidderCode: psb.seat,
          adapterCode: psb.seat,
        })),
      }));
      return { seatBids, errors: [] };
    },
  };
}

// Only run fixtures whose outgoingRequests reference bidders we know about
// AND that have a valid response.bids.id to assert against
const KNOWN_BIDDERS = new Set(['appnexus', 'audienceNetwork', 'rubicon']);

function canRunFixture(spec: ExchangeSpec): boolean {
  const bidderNames = Object.keys(spec.outgoingRequests ?? {});
  if (bidderNames.length === 0) return false;
  if (!bidderNames.every((name) => KNOWN_BIDDERS.has(name))) return false;
  // Must have a response.bids.id to assert against
  if (typeof spec.response?.bids?.id !== 'string') return false;
  return true;
}

describe('Exchange Go fixture tests (TEST-02)', () => {
  const fixtureFiles = readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.json'));

  // targeting-with-winners.json is the canonical first fixture
  const targetingFixture = 'targeting-with-winners.json';
  const targetingPath = join(FIXTURE_DIR, targetingFixture);

  it(`runs ${targetingFixture}`, async () => {
    const spec = JSON.parse(readFileSync(targetingPath, 'utf-8')) as ExchangeSpec;
    const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });

    const adapterMap = new Map<string, AdaptedBidder>();
    for (const [bidderName, outgoing] of Object.entries(spec.outgoingRequests)) {
      adapterMap.set(bidderName, makeMockBidder(outgoing.mockResponse?.pbsSeatBids ?? []));
    }

    const bidders = Array.from(adapterMap.entries()).map(([name, adaptedBidder]) => ({
      bidderName: name,
      bidderCoreName: name,
      adaptedBidder,
    }));

    const result = await exchange.holdAuction(
      {
        bidRequest: spec.incomingRequest.ortbRequest as any,
        bidders,
        startTime: new Date(),
        account: { id: '' },
      },
      { enabled: false, data: { request: '', response: '' } },
    );

    expect(result.bidResponse.id).toBe(spec.response.bids.id);
  });

  // Run all other fixtures that only reference known bidders
  const runnableFixtures = fixtureFiles.filter((f) => {
    if (f === targetingFixture) return false;
    try {
      const spec = JSON.parse(readFileSync(join(FIXTURE_DIR, f), 'utf-8')) as ExchangeSpec;
      return canRunFixture(spec);
    } catch {
      return false;
    }
  });

  for (const file of runnableFixtures) {
    it(`fixture: ${file}`, async () => {
      const spec = JSON.parse(readFileSync(join(FIXTURE_DIR, file), 'utf-8')) as ExchangeSpec;
      const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });

      const adapterMap = new Map<string, AdaptedBidder>();
      for (const [bidderName, outgoing] of Object.entries(spec.outgoingRequests)) {
        adapterMap.set(bidderName, makeMockBidder(outgoing.mockResponse?.pbsSeatBids ?? []));
      }

      const bidders = Array.from(adapterMap.entries()).map(([name, adaptedBidder]) => ({
        bidderName: name,
        bidderCoreName: name,
        adaptedBidder,
      }));

      const result = await exchange.holdAuction(
        {
          bidRequest: spec.incomingRequest.ortbRequest as any,
          bidders,
          startTime: new Date(),
          account: { id: '' },
        },
        { enabled: false, data: { request: '', response: '' } },
      );

      expect(result.bidResponse.id).toBe(spec.response.bids.id);
    });
  }
});
