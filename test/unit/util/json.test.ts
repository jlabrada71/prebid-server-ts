import { safeParseJSON, safeStringifyJSON } from '../../../src/util/json';

describe('json util', () => {
  describe('safeParseJSON', () => {
    it('parses valid JSON', () => {
      expect(safeParseJSON<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
    });

    it('returns null for invalid JSON', () => {
      expect(safeParseJSON('{bad}')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(safeParseJSON('')).toBeNull();
    });
  });

  describe('safeStringifyJSON', () => {
    it('serializes an object to JSON', () => {
      expect(safeStringifyJSON({ a: 1 })).toBe('{"a":1}');
    });

    it('returns null for circular references', () => {
      const circular: Record<string, unknown> = {};
      circular['self'] = circular;
      expect(safeStringifyJSON(circular)).toBeNull();
    });
  });
});
