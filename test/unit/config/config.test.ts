import { loadConfig } from '../../../src/config/index';
import type { Configuration } from '../../../src/config/index';

describe('config', () => {
  describe('loadConfig', () => {
    it('returns a Configuration with defaults when no overrides given', () => {
      const cfg = loadConfig({});
      expect(cfg.port).toBe(8000);
      expect(cfg.adminPort).toBe(6060);
      expect(cfg.maxRequestSize).toBe(0);
      expect(cfg.auctionTimeouts.default).toBe(0);
      expect(cfg.currencyConverter.fetchIntervalSeconds).toBe(1800);
    });

    it('overrides port from provided values', () => {
      const cfg = loadConfig({ port: 9000 });
      expect(cfg.port).toBe(9000);
    });

    it('validates and rejects negative maxRequestSize', () => {
      expect(() => loadConfig({ maxRequestSize: -1 })).toThrow();
    });

    it('has gdpr enabled by default', () => {
      const cfg = loadConfig({});
      expect(cfg.gdpr.enabled).toBe(true);
    });

    it('type-check: Configuration has expected shape', () => {
      const cfg: Configuration = loadConfig({});
      const _port: number = cfg.port;
      const _url: string = cfg.externalUrl;
      expect(typeof _port).toBe('number');
      expect(typeof _url).toBe('string');
    });

    it('has correct currency converter defaults', () => {
      const cfg = loadConfig({});
      expect(cfg.currencyConverter.fetchUrl).toContain('cdn.jsdelivr.net');
      expect(cfg.currencyConverter.fetchTimeoutMilliseconds).toBe(1000);
    });

    it('has correct host cookie defaults', () => {
      const cfg = loadConfig({});
      expect(cfg.hostCookie.cookieName).toBe('uids');
      expect(cfg.hostCookie.ttlDays).toBe(90);
    });
  });
});
