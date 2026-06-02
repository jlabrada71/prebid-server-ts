import { generateUUID, isValidUUID } from '../../../src/util/uuid';

describe('uuid util', () => {
  it('generateUUID returns a valid v4 UUID string', () => {
    const id = generateUUID();
    expect(typeof id).toBe('string');
    expect(isValidUUID(id)).toBe(true);
  });

  it('generates unique values on each call', () => {
    expect(generateUUID()).not.toBe(generateUUID());
  });

  it('isValidUUID rejects non-UUID strings', () => {
    expect(isValidUUID('not-a-uuid')).toBe(false);
    expect(isValidUUID('')).toBe(false);
  });
});
