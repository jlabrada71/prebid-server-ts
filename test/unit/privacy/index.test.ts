import { ActivityResult, Activity, ActivityControl } from '../../../src/privacy/index';

describe('privacy', () => {
  describe('ActivityResult', () => {
    it('has Abstain, Allow, Deny values', () => {
      expect(ActivityResult.Abstain).toBeDefined();
      expect(ActivityResult.Allow).toBeDefined();
      expect(ActivityResult.Deny).toBeDefined();
    });
  });

  describe('Activity', () => {
    it('has expected activity names', () => {
      expect(Activity.SyncUser).toBe('sync_user');
      expect(Activity.FetchBids).toBe('fetch_bids');
      expect(Activity.TransmitUserFPD).toBe('transmit_user_fpd');
      expect(Activity.TransmitPreciseGeo).toBe('transmit_precise_geo');
    });
  });

  describe('ActivityControl', () => {
    it('allows all activities when no config provided', () => {
      const ac = new ActivityControl(null);
      expect(ac.isAllowed(Activity.SyncUser)).toBe(true);
      expect(ac.isAllowed(Activity.FetchBids)).toBe(true);
      expect(ac.isAllowed(Activity.TransmitPreciseGeo)).toBe(true);
    });

    it('denies specific activity when configured', () => {
      const ac = new ActivityControl({ syncUser: ActivityResult.Deny });
      expect(ac.isAllowed(Activity.SyncUser)).toBe(false);
    });

    it('allows activity when explicitly set to Allow', () => {
      const ac = new ActivityControl({ fetchBids: ActivityResult.Allow });
      expect(ac.isAllowed(Activity.FetchBids)).toBe(true);
    });
  });
});
