import { AllowAll, DenyAll, AllowBidRequestOnly, AlwaysAllowPermissions, AlwaysDenyPermissions } from '../../../src/gdpr/index';
import type { Permissions } from '../../../src/gdpr/index';

describe('gdpr', () => {
  describe('AuctionPermissions constants', () => {
    it('AllowAll permits everything', () => {
      expect(AllowAll.allowBidRequest).toBe(true);
      expect(AllowAll.passGeo).toBe(true);
      expect(AllowAll.passID).toBe(true);
    });

    it('DenyAll blocks everything', () => {
      expect(DenyAll.allowBidRequest).toBe(false);
      expect(DenyAll.passGeo).toBe(false);
      expect(DenyAll.passID).toBe(false);
    });

    it('AllowBidRequestOnly permits bid request only', () => {
      expect(AllowBidRequestOnly.allowBidRequest).toBe(true);
      expect(AllowBidRequestOnly.passGeo).toBe(false);
      expect(AllowBidRequestOnly.passID).toBe(false);
    });
  });

  describe('AlwaysAllowPermissions', () => {
    it('satisfies the Permissions interface', () => {
      const perms: Permissions = new AlwaysAllowPermissions();
      expect(perms).toBeDefined();
    });

    it('returns AllowAll for any bidder', () => {
      const perms = new AlwaysAllowPermissions();
      const result = perms.auctionActivitiesAllowed('appnexus', 'consent-string');
      expect(result.allowBidRequest).toBe(true);
      expect(result.passGeo).toBe(true);
      expect(result.passID).toBe(true);
    });
  });

  describe('AlwaysDenyPermissions', () => {
    it('returns DenyAll for any bidder', () => {
      const perms = new AlwaysDenyPermissions();
      const result = perms.auctionActivitiesAllowed('appnexus', 'consent-string');
      expect(result.allowBidRequest).toBe(false);
    });
  });
});
