import { describe, expect, it } from 'vitest';
import { validateScenarioPayload } from '../../src/domain/scenarioPayload';
import { happyPathFixture } from '../../src/fixtures/happyPath';
import { LIMITS } from '../../src/domain/limits';

describe('validateScenarioPayload', () => {
  it('parses a well-formed payload', () => {
    const result = validateScenarioPayload(happyPathFixture.payload);
    expect(result.issues).toHaveLength(0);
    expect(result.parsed?.eventType.id).toBe('order-created');
  });

  it('flags a missing eventType', () => {
    const { eventType: _eventType, ...rest } = happyPathFixture.payload as Record<string, unknown>;
    const result = validateScenarioPayload(rest);
    expect(result.issues.some((i) => i.path === '/payload/eventType')).toBe(true);
  });

  it('flags too many consumers as a limit issue, not an invalid-shape issue', () => {
    const consumers = Array.from({ length: LIMITS.MAX_CONSUMERS + 1 }, (_, i) => ({
      name: `c${i}`,
      compatibleWith: '1.0.0',
    }));
    const result = validateScenarioPayload({ ...happyPathFixture.payload, consumers });
    expect(result.issues.some((i) => i.kind === 'limit')).toBe(true);
  });

  it('flags a malformed schema shape', () => {
    const result = validateScenarioPayload({
      ...happyPathFixture.payload,
      candidateVersion: { version: '9.9.9', schema: { type: 'object' } },
    });
    expect(result.issues.length).toBeGreaterThan(0);
  });
});
