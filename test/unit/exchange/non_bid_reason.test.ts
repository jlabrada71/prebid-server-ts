import {
  NonBidReason,
  errorToNonBidReason,
  SeatNonBidBuilder,
} from '../../../src/exchange/non_bid_reason';
import { Timeout, BadServerResponse } from '../../../src/errortypes/index';
import type { PbsOrtbBid } from '../../../src/exchange/entities/index';
import type { OrtbBid } from '../../../src/openrtb_ext/openrtb';

describe('NonBidReason', () => {
  it('has expected numeric codes', () => {
    expect(NonBidReason.ErrorGeneral).toBe(100);
    expect(NonBidReason.ErrorTimeout).toBe(101);
    expect(NonBidReason.ResponseRejectedBelowFloor).toBe(301);
  });
});

describe('errorToNonBidReason', () => {
  it('maps Timeout error to ErrorTimeout', () => {
    expect(errorToNonBidReason(new Timeout('t'))).toBe(NonBidReason.ErrorTimeout);
  });

  it('maps unknown error to ErrorGeneral', () => {
    expect(errorToNonBidReason(new Error('unknown'))).toBe(NonBidReason.ErrorGeneral);
  });

  it('maps BadServerResponse to ErrorGeneral', () => {
    expect(errorToNonBidReason(new BadServerResponse('bad'))).toBe(NonBidReason.ErrorGeneral);
  });
});

describe('SeatNonBidBuilder', () => {
  const makeBid = (impid: string, price: number): PbsOrtbBid => ({
    bid: { id: 'b1', impid, price } as OrtbBid,
    bidType: 'banner',
    dealPriority: 0,
    dealTierSatisfied: false,
    generatedBidID: '',
    originalBidCPM: price,
    originalBidCur: 'USD',
    targetBidderCode: '',
    adapterCode: 'appnexus',
  });

  it('rejectBid appends a NonBid entry for the seat', () => {
    const builder = new SeatNonBidBuilder();
    builder.rejectBid(makeBid('imp1', 1.5), NonBidReason.ResponseRejectedBelowFloor, 'appnexus');
    const result = builder.build();
    expect(result['appnexus']).toHaveLength(1);
    expect(result['appnexus']?.[0]?.impId).toBe('imp1');
    expect(result['appnexus']?.[0]?.statusCode).toBe(301);
  });

  it('rejectImps appends NonBid entries for each imp', () => {
    const builder = new SeatNonBidBuilder();
    builder.rejectImps(['imp1', 'imp2'], NonBidReason.ErrorTimeout, 'rubicon');
    const result = builder.build();
    expect(result['rubicon']).toHaveLength(2);
  });

  it('rejectBid with null bid does nothing', () => {
    const builder = new SeatNonBidBuilder();
    builder.rejectBid(null, NonBidReason.ErrorGeneral, 'appnexus');
    expect(builder.build()).toEqual({});
  });
});
