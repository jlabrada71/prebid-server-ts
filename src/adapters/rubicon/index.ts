import type { OrtbBidRequest, OrtbBidResponse } from '../../openrtb_ext/openrtb.js';
import type { Bidder, RequestData, ResponseData, ExtraRequestInfo } from '../index.js';
import { newBidderResponse } from '../index.js';
import type { BidderResponse } from '../index.js';

export class RubiconBidder implements Bidder {
  constructor(
    private readonly endpointURL: string,
    private readonly xapiUsername: string,
    private readonly xapiPassword: string,
  ) {}

  makeRequests(request: OrtbBidRequest, _reqInfo: ExtraRequestInfo): RequestData[] {
    const imps = request.imp ?? [];
    const authHeader =
      'Basic ' + Buffer.from(`${this.xapiUsername}:${this.xapiPassword}`).toString('base64');

    return imps.map((imp) => ({
      method: 'POST',
      uri: this.endpointURL,
      // Strip ext and cur per rubicon XAPI requirements
      body: JSON.stringify({ ...request, imp: [imp], ext: undefined, cur: undefined }),
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
        Accept: 'application/json',
        Authorization: authHeader,
      },
    }));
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
        errors: [new Error('failed to parse rubicon bid response')],
      };
    }

    const br = newBidderResponse();
    for (const seatBid of parsed.seatbid ?? []) {
      for (const bid of seatBid.bid ?? []) {
        br.bids.push({ bid, bidType: 'banner' });
      }
    }
    return { response: br, errors: [] };
  }
}
