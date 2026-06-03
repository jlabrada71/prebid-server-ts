import { Stage, EmptyPlanBuilder } from '../../../src/hooks/index';
import type { ExecutionPlanBuilder } from '../../../src/hooks/index';

describe('hooks', () => {
  describe('Stage', () => {
    it('has all expected stage names', () => {
      expect(Stage.Entrypoint).toBe('entrypoint');
      expect(Stage.RawAuctionRequest).toBe('raw_auction_request');
      expect(Stage.BidderRequest).toBe('bidder_request');
      expect(Stage.AuctionResponse).toBe('auction_response');
    });
  });

  describe('EmptyPlanBuilder', () => {
    it('satisfies ExecutionPlanBuilder interface', () => {
      const builder: ExecutionPlanBuilder = new EmptyPlanBuilder();
      expect(builder).toBeDefined();
    });

    it('returns empty plan for every stage', () => {
      const builder = new EmptyPlanBuilder();
      expect(builder.planForEntrypointStage('/openrtb2/auction')).toEqual([]);
      expect(builder.planForRawAuctionStage('/openrtb2/auction', {})).toEqual([]);
      expect(builder.planForBidderRequestStage('/openrtb2/auction', {})).toEqual([]);
      expect(builder.planForAuctionResponseStage('/openrtb2/auction', {})).toEqual([]);
    });
  });
});
