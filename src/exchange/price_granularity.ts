export interface PriceGranularityRange {
  min: number;
  max: number;
  increment: number;
}

export interface PriceGranularity {
  precision: number;
  ranges: PriceGranularityRange[];
}

export const GranularityPreset = {
  Low: 'low',
  Med: 'med',
  High: 'high',
  Auto: 'auto',
  Dense: 'dense',
} as const;
export type GranularityPreset = (typeof GranularityPreset)[keyof typeof GranularityPreset];

export const lowGranularity: PriceGranularity = {
  precision: 2,
  ranges: [{ min: 0, max: 5, increment: 0.5 }],
};

export const medGranularity: PriceGranularity = {
  precision: 2,
  ranges: [{ min: 0, max: 20, increment: 0.1 }],
};

export const highGranularity: PriceGranularity = {
  precision: 2,
  ranges: [{ min: 0, max: 20, increment: 0.01 }],
};

export const autoGranularity: PriceGranularity = {
  precision: 2,
  ranges: [
    { min: 0, max: 5, increment: 0.05 },
    { min: 5, max: 10, increment: 0.1 },
    { min: 10, max: 20, increment: 0.5 },
  ],
};

export const denseGranularity: PriceGranularity = {
  precision: 2,
  ranges: [
    { min: 0, max: 3, increment: 0.01 },
    { min: 3, max: 8, increment: 0.05 },
    { min: 8, max: 20, increment: 0.5 },
  ],
};

export const granularityPresets: Record<GranularityPreset, PriceGranularity> = {
  low: lowGranularity,
  med: medGranularity,
  high: highGranularity,
  auto: autoGranularity,
  dense: denseGranularity,
};

export function getPriceBucket(cpm: number, granularity: PriceGranularity): string {
  const { precision, ranges } = granularity;

  let bucketMax = 0;
  let increment = 0;
  let bucketMin = 0;

  for (const range of ranges) {
    if (range.max > bucketMax) bucketMax = range.max;
    if (cpm >= range.min && cpm <= range.max) {
      increment = range.increment;
      bucketMin = range.min;
    }
  }

  if (cpm > bucketMax) {
    return bucketMax.toFixed(precision);
  }

  if (increment > 0) {
    const increments = Math.floor((cpm - bucketMin) / increment);
    const rounded = increments * increment + bucketMin;
    return rounded.toFixed(precision);
  }

  return (0).toFixed(precision);
}
