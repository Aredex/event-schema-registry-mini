import { describe, expect, it } from 'vitest';
import { validateInputEnvelope, validateOutputEnvelope } from '../../src/contracts/validate';
import { happyPathFixture } from '../../src/fixtures/happyPath';

describe('validateInputEnvelope', () => {
  it('accepts a well-formed input envelope', () => {
    expect(validateInputEnvelope(happyPathFixture).valid).toBe(true);
  });

  it('rejects a non-object input', () => {
    const result = validateInputEnvelope('not an object');
    expect(result.valid).toBe(false);
  });

  it('rejects a wrong schemaVersion', () => {
    const result = validateInputEnvelope({ ...happyPathFixture, schemaVersion: '2.0.0' });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === '/schemaVersion')).toBe(true);
  });

  it('rejects an invalid scenarioId', () => {
    const result = validateInputEnvelope({ ...happyPathFixture, scenarioId: 'Not Valid!' });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === '/scenarioId')).toBe(true);
  });

  it('rejects unknown top-level properties', () => {
    const result = validateInputEnvelope({ ...happyPathFixture, extra: true });
    expect(result.valid).toBe(false);
  });

  it('rejects a payload with more than 200 properties', () => {
    const bigPayload = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`k${i}`, i]));
    const result = validateInputEnvelope({ ...happyPathFixture, payload: bigPayload });
    expect(result.valid).toBe(false);
  });

  it('rejects a missing options.deterministic', () => {
    const result = validateInputEnvelope({ ...happyPathFixture, options: {} });
    expect(result.valid).toBe(false);
  });
});

describe('validateOutputEnvelope', () => {
  const validOutput = {
    schemaVersion: '1.0.0' as const,
    runId: 'run_1',
    status: 'completed' as const,
    summary: 'ok',
    findings: [{ ruleId: 'X', severity: 'info' as const, message: 'hi' }],
    evidence: { rulesVersion: '1.0.0', scenarioId: 'happy-path' },
  };

  it('accepts a well-formed output envelope', () => {
    expect(validateOutputEnvelope(validOutput).valid).toBe(true);
  });

  it('rejects an invalid status', () => {
    expect(validateOutputEnvelope({ ...validOutput, status: 'weird' }).valid).toBe(false);
  });

  it('rejects a finding with an invalid severity', () => {
    const result = validateOutputEnvelope({
      ...validOutput,
      findings: [{ ruleId: 'X', severity: 'nope', message: 'hi' }],
    });
    expect(result.valid).toBe(false);
  });

  it('rejects more than 1000 findings', () => {
    const findings = Array.from({ length: 1001 }, (_, i) => ({
      ruleId: `R${i}`,
      severity: 'info' as const,
      message: 'x',
    }));
    expect(validateOutputEnvelope({ ...validOutput, findings }).valid).toBe(false);
  });
});
