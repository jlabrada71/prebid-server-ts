import type { OrtbBidRequest, OrtbBidResponse } from '../../openrtb_ext/openrtb.js';
import type { Bidder, RequestData, ResponseData, ExtraRequestInfo } from '../index.js';
import { newBidderResponse } from '../index.js';
import type { BidderResponse } from '../index.js';

const ENDPOINT_URL = 'http://ib.adnxs.com/openrtb2';
const MAX_IMPS_PER_REQUEST = 10;

export class AppnexusBidder implements Bidder {
  makeRequests(request: OrtbBidRequest, _reqInfo: ExtraRequestInfo): RequestData[] {
    const imps = request.imp ?? [];
    const results: RequestData[] = [];

    for (let i = 0; i < imps.length; i += MAX_IMPS_PER_REQUEST) {
      const batch = imps.slice(i, i + MAX_IMPS_PER_REQUEST);

      // Check if any imp in this batch has a member param
      let memberId: string | undefined;
      for (const imp of batch) {
        const extPrebid = (imp.ext as Record<string, unknown> | undefined)?.['prebid'] as
          | Record<string, unknown>
          | undefined;
        const extBidder = extPrebid?.['bidder'] as Record<string, unknown> | undefined;
        const appnexusExt = extBidder?.['appnexus'] as Record<string, unknown> | undefined;
        if (appnexusExt?.['member']) {
          memberId = String(appnexusExt['member']);
          break;
        }
      }

      const uri = memberId ? `${ENDPOINT_URL}?member_id=${memberId}` : ENDPOINT_URL;

      results.push({
        method: 'POST',
        uri,
        body: JSON.stringify({ ...request, imp: batch }),
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return results;
  }

  makeBids(
    _internalRequest: OrtbBidRequest,
    _externalRequest: RequestData,
    response: ResponseData,
  ): { response: BidderResponse; errors: Error[] } {
    if (response.status === 204) {
      return { response: newBidderResponse(), errors: [] };
    }
    if (response.status >= 400) {
      return {
        response: newBidderResponse(),
        errors: [new Error(`unexpected status: ${response.status}`)],
      };
    }

    let parsed: OrtbBidResponse;
    try {
      parsed = JSON.parse(response.body) as OrtbBidResponse;
    } catch {
      return {
        response: newBidderResponse(),
        errors: [new Error('failed to parse bid response')],
      };
    }

    const br = newBidderResponse();
    for (const seatBid of parsed.seatbid ?? []) {
      for (const bid of seatBid.bid ?? []) {
        const extPrebid = (bid.ext as Record<string, unknown> | undefined)?.['prebid'] as
          | Record<string, unknown>
          | undefined;
        const bidType =
          extPrebid?.['type'] === 'video' ? ('video' as const) : ('banner' as const);
        br.bids.push({ bid, bidType });
      }
    }
    return { response: br, errors: [] };
  }
}
