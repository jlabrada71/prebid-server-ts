const ISO_4217_PATTERN = /^[A-Z]{3}$/;

function validateCurrency(code: string): void {
  if (!ISO_4217_PATTERN.test(code)) {
    throw new Error(`Invalid currency code: ${code}`);
  }
}

export class ConversionNotFoundError extends Error {
  constructor(from: string, to: string) {
    super(`No conversion rate found: ${from} -> ${to}`);
    this.name = 'ConversionNotFoundError';
  }
}

export interface Conversions {
  getRate(from: string, to: string): number;
}

export class Rates implements Conversions {
  constructor(private readonly conversions: Record<string, Record<string, number>>) {}

  getRate(from: string, to: string): number {
    validateCurrency(from);
    validateCurrency(to);
    if (from === to) return 1;

    // Direct
    const direct = this.conversions[from]?.[to];
    if (direct !== undefined) return direct;

    // Inverse
    const inverse = this.conversions[to]?.[from];
    if (inverse !== undefined) return 1 / inverse;

    // Intermediate
    for (const intermediate of Object.keys(this.conversions)) {
      const fromToMid = this.conversions[from]?.[intermediate] ??
        (this.conversions[intermediate]?.[from] !== undefined
          ? 1 / this.conversions[intermediate][from]!
          : undefined);
      const midToTo = this.conversions[intermediate]?.[to] ??
        (this.conversions[to]?.[intermediate] !== undefined
          ? 1 / this.conversions[to][intermediate]!
          : undefined);
      if (fromToMid !== undefined && midToTo !== undefined) {
        return fromToMid * midToTo;
      }
    }

    throw new ConversionNotFoundError(from, to);
  }
}

export class ConstantRates implements Conversions {
  getRate(from: string, to: string): number {
    if (from === to) return 1;
    throw new ConversionNotFoundError(from, to);
  }
}

interface RateConverterConfig {
  fetchUrl: string;
  fetchIntervalSeconds: number;
  fetchTimeoutMilliseconds: number;
  staleRatesSeconds: number;
}

interface CurrencyFile {
  conversions: Record<string, Record<string, number>>;
}

export class RateConverter {
  private rates: Conversions = new ConstantRates();
  private lastUpdated: Date | null = null;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly cfg: RateConverterConfig) {}

  start(): void {
    if (!this.cfg.fetchUrl || this.cfg.fetchIntervalSeconds <= 0) return;
    void this.fetch();
    this.intervalHandle = setInterval(() => void this.fetch(), this.cfg.fetchIntervalSeconds * 1000);
  }

  stop(): void {
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  convert(from: string, to: string, amount: number): number {
    if (from === to) return amount;
    const rate = this.rates.getRate(from, to);
    return amount * rate;
  }

  currentRates(): Conversions {
    return this.rates;
  }

  lastUpdatedAt(): Date | null {
    return this.lastUpdated;
  }

  setRatesForTest(rates: Conversions): void {
    this.rates = rates;
    this.lastUpdated = new Date();
  }

  private async fetch(): Promise<void> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.cfg.fetchTimeoutMilliseconds);
      const res = await globalThis.fetch(this.cfg.fetchUrl, { signal: controller.signal });
      clearTimeout(timer);
      const data = await res.json() as CurrencyFile;
      if (data?.conversions) {
        this.rates = new Rates(data.conversions);
        this.lastUpdated = new Date();
      }
    } catch {
      // keep stale rates
    }
  }
}
