import {
  getPriceBucket,
  GranularityPreset,
  medGranularity,
  highGranularity,
  autoGranularity,
} from '../../../src/exchange/price_granularity';
import type { PriceGranularity } from '../../../src/exchange/price_granularity';

describe('getPriceBucket', () => {
  describe('medium granularity (0–20 in 0.10 increments, precision 2)', () => {
    it('buckets $1.56 to "1.50"', () => {
      expect(getPriceBucket(1.56, medGranularity)).toBe('1.50');
    });

    it('buckets $0.00 to "0.00"', () => {
      expect(getPriceBucket(0, medGranularity)).toBe('0.00');
    });

    it('caps at max $20.00 for price $25', () => {
      expect(getPriceBucket(25, medGranularity)).toBe('20.00');
    });

    it('buckets $1.05 to "1.00"', () => {
      expect(getPriceBucket(1.05, medGranularity)).toBe('1.00');
    });
  });

  describe('high granularity (0–20 in 0.01 increments, precision 2)', () => {
    it('buckets $1.56 to "1.56"', () => {
      expect(getPriceBucket(1.56, highGranularity)).toBe('1.56');
    });
  });

  describe('auto granularity', () => {
    it('buckets $0.52 with 0.05 increment to "0.50"', () => {
      expect(getPriceBucket(0.52, autoGranularity)).toBe('0.50');
    });

    it('buckets $5.01 with 0.10 increment to "5.00"', () => {
      expect(getPriceBucket(5.01, autoGranularity)).toBe('5.00');
    });
  });

  describe('custom granularity', () => {
    const custom: PriceGranularity = {
      precision: 2,
      ranges: [{ min: 0, max: 5, increment: 0.5 }],
    };

    it('buckets $2.7 to "2.50"', () => {
      expect(getPriceBucket(2.7, custom)).toBe('2.50');
    });

    it('caps at max $5.00 for price $6', () => {
      expect(getPriceBucket(6, custom)).toBe('5.00');
    });
  });
});

describe('GranularityPreset', () => {
  it('has expected preset names', () => {
    expect(GranularityPreset.Low).toBe('low');
    expect(GranularityPreset.Med).toBe('med');
    expect(GranularityPreset.High).toBe('high');
    expect(GranularityPreset.Auto).toBe('auto');
    expect(GranularityPreset.Dense).toBe('dense');
  });
});
