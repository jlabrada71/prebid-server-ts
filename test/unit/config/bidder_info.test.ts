import path from 'path';
import { loadBidderInfos } from '../../../src/config/bidder_info';

const staticDir = path.resolve(__dirname, '../../../static/bidder-info');

describe('bidder_info', () => {
  it('loads all bidder info files from the static directory', () => {
    const infos = loadBidderInfos(staticDir);
    expect(Object.keys(infos).length).toBeGreaterThan(250);
  });

  it('parses appnexus endpoint correctly', () => {
    const infos = loadBidderInfos(staticDir);
    expect(infos['appnexus']).toBeDefined();
    expect(infos['appnexus']?.endpoint).toBe('http://ib.adnxs.com/openrtb2');
  });

  it('parses gvlVendorID for appnexus', () => {
    const infos = loadBidderInfos(staticDir);
    expect(infos['appnexus']?.gvlVendorID).toBe(32);
  });

  it('parses capabilities for appnexus', () => {
    const infos = loadBidderInfos(staticDir);
    const caps = infos['appnexus']?.capabilities;
    expect(caps?.site?.mediaTypes).toContain('banner');
  });
});
