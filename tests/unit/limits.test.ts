import { describe, expect, it } from 'vitest';
import { measureDepth } from '../../src/domain/limits';

describe('measureDepth', () => {
  it('returns 0 for scalars', () => {
    expect(measureDepth('x')).toBe(0);
    expect(measureDepth(42)).toBe(0);
    expect(measureDepth(null)).toBe(0);
  });

  it('measures nested objects', () => {
    expect(measureDepth({ a: { b: { c: 1 } } })).toBe(3);
  });

  it('measures nested arrays', () => {
    expect(measureDepth([1, [2, [3]]])).toBe(3);
  });
});
