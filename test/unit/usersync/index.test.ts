import { SyncType, Cookie, buildSyncers } from '../../../src/usersync/index';
import type { Syncer } from '../../../src/usersync/index';
import type { BidderInfos } from '../../../src/config/bidder_info';

describe('usersync', () => {
  describe('SyncType', () => {
    it('has iframe and redirect values', () => {
      expect(SyncType.Iframe).toBe('iframe');
      expect(SyncType.Redirect).toBe('redirect');
    });
  });

  describe('Cookie', () => {
    it('stores and retrieves a uid', () => {
      const cookie = new Cookie();
      cookie.setUID('appnexus', 'abc123', new Date(Date.now() + 86400000));
      expect(cookie.getUID('appnexus')?.uid).toBe('abc123');
    });

    it('returns undefined for unknown bidder', () => {
      expect(new Cookie().getUID('unknown')).toBeUndefined();
    });

    it('reports hasAnyLiveSyncs as false on empty cookie', () => {
      expect(new Cookie().hasAnyLiveSyncs()).toBe(false);
    });

    it('reports hasAnyLiveSyncs as true when a non-expired uid exists', () => {
      const cookie = new Cookie();
      cookie.setUID('rubicon', 'xyz', new Date(Date.now() + 86400000));
      expect(cookie.hasAnyLiveSyncs()).toBe(true);
    });

    it('does not report expired uid as live', () => {
      const cookie = new Cookie();
      cookie.setUID('rubicon', 'xyz', new Date(Date.now() - 1000));
      expect(cookie.hasAnyLiveSyncs()).toBe(false);
    });
  });

  describe('buildSyncers', () => {
    it('returns a syncer for a bidder with userSync config', () => {
      const infos: BidderInfos = {
        appnexus: {
          endpoint: '',
          disabled: false,
          whiteLabelOnly: false,
          extraAdapterInfo: '',
          modifyingVastXmlAllowed: false,
          gvlVendorID: 32,
          geoscope: [],
          userSync: {
            key: 'adnxs',
            supports: ['redirect'],
            redirect: { url: 'https://ib.adnxs.com/getuid?{{.RedirectURL}}', userMacro: '$UID' },
          },
        },
      };
      const syncers = buildSyncers(infos);
      expect(syncers.get('appnexus')).toBeDefined();
      expect((syncers.get('appnexus') as Syncer).key()).toBe('adnxs');
    });

    it('skips bidders without userSync config', () => {
      const infos: BidderInfos = {
        nobidder: {
          endpoint: '',
          disabled: false,
          whiteLabelOnly: false,
          extraAdapterInfo: '',
          modifyingVastXmlAllowed: false,
          gvlVendorID: 0,
          geoscope: [],
        },
      };
      expect(buildSyncers(infos).size).toBe(0);
    });
  });
});
