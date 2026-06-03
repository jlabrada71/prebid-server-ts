import { Rates, ConstantRates, RateConverter, ConversionNotFoundError } from '../../../src/currency/index';

describe('Rates', () => {
  const rates = new Rates({
    USD: { EUR: 0.85, GBP: 0.73 },
    EUR: { GBP: 0.86 },
  });

  it('returns 1 for same currency', () => {
    expect(rates.getRate('USD', 'USD')).toBe(1);
  });

  it('returns direct rate USD->EUR', () => {
    expect(rates.getRate('USD', 'EUR')).toBeCloseTo(0.85);
  });

  it('returns inverse rate EUR->USD', () => {
    expect(rates.getRate('EUR', 'USD')).toBeCloseTo(1 / 0.85);
  });

  it('finds GBP->EUR via inverse of EUR.GBP', () => {
    // EUR.GBP=0.86 means 1EUR=0.86GBP, so 1GBP=1/0.86 EUR
    const rate = rates.getRate('GBP', 'EUR');
    expect(rate).toBeCloseTo(1 / 0.86, 5);
  });

  it('throws ConversionNotFoundError for unknown pair', () => {
    expect(() => rates.getRate('USD', 'JPY')).toThrow(ConversionNotFoundError);
  });

  it('throws for unrecognized currency code', () => {
    expect(() => rates.getRate('USD', 'INVALID')).toThrow();
  });
});

describe('ConstantRates', () => {
  const cr = new ConstantRates();

  it('returns 1 for same currency', () => {
    expect(cr.getRate('USD', 'USD')).toBe(1);
  });

  it('throws ConversionNotFoundError for any cross-currency conversion', () => {
    expect(() => cr.getRate('USD', 'EUR')).toThrow(ConversionNotFoundError);
  });
});

describe('RateConverter', () => {
  it('convert() returns same amount for same currency', () => {
    const rc = new RateConverter({ fetchUrl: '', fetchIntervalSeconds: 0, fetchTimeoutMilliseconds: 100, staleRatesSeconds: 0 });
    expect(rc.convert('USD', 'USD', 10)).toBe(10);
  });

  it('convert() applies rate when rates are loaded', () => {
    const rc = new RateConverter({ fetchUrl: '', fetchIntervalSeconds: 0, fetchTimeoutMilliseconds: 100, staleRatesSeconds: 0 });
    rc.setRatesForTest(new Rates({ USD: { EUR: 0.85 } }));
    expect(rc.convert('USD', 'EUR', 100)).toBeCloseTo(85);
  });

  it('convert() throws when no rate is available', () => {
    const rc = new RateConverter({ fetchUrl: '', fetchIntervalSeconds: 0, fetchTimeoutMilliseconds: 100, staleRatesSeconds: 0 });
    expect(() => rc.convert('USD', 'EUR', 100)).toThrow();
  });
});
