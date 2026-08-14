import { describe, expect, it } from 'vitest';
import { runScenario } from '../../src/domain/runner';
import { validateOutputEnvelope } from '../../src/contracts/validate';
import {
  adversarialFixture,
  boundaryFixture,
  dependencyDownFixture,
  happyPathFixture,
  invalidInputFixture,
} from '../../src/fixtures';

describe('runScenario · happy-path (P16-R1, P16-R2)', () => {
  it('completes and finds no affected consumers', () => {
    const output = runScenario(happyPathFixture);
    expect(validateOutputEnvelope(output).valid).toBe(true);
    expect(output.status).toBe('completed');
    expect(output.findings.some((f) => f.ruleId === 'CONSUMER_AFFECTED')).toBe(false);
  });
});

describe('runScenario · invalid-input', () => {
  it('fails with typed INPUT_INVALID findings referencing distinct paths', () => {
    const output = runScenario(invalidInputFixture);
    expect(validateOutputEnvelope(output).valid).toBe(true);
    expect(output.status).toBe('failed');
    expect(output.findings.length).toBeGreaterThanOrEqual(2);
    expect(output.findings.every((f) => f.ruleId === 'INPUT_INVALID')).toBe(true);
    const paths = new Set(output.findings.map((f) => f.evidencePath));
    expect(paths.size).toBeGreaterThan(1);
  });
});

describe('runScenario · boundary (P16-R3, P16-R4)', () => {
  it('completes exactly at the schema/consumer size limit', () => {
    const output = runScenario(boundaryFixture);
    expect(validateOutputEnvelope(output).valid).toBe(true);
    expect(output.status).toBe('completed');
  });

  it('fails with LIMIT_EXCEEDED one field beyond the limit', () => {
    const payload = boundaryFixture.payload as {
      candidateVersion: { version: string; schema: { properties: Record<string, unknown>; required: string[] } };
    };
    const overLimitSchema = {
      ...payload.candidateVersion.schema,
      properties: { ...payload.candidateVersion.schema.properties, oneMoreField: { type: 'string' } },
      required: [...payload.candidateVersion.schema.required, 'oneMoreField'],
    };
    const output = runScenario({
      ...boundaryFixture,
      payload: {
        ...boundaryFixture.payload,
        candidateVersion: { version: '1.0.2', schema: overLimitSchema },
      },
    });
    expect(output.status).toBe('failed');
    expect(output.findings.some((f) => f.ruleId === 'LIMIT_EXCEEDED')).toBe(true);
  });
});

describe('runScenario · adversarial', () => {
  it('treats hostile strings as plain text and still finds the real breaking change', () => {
    const output = runScenario(adversarialFixture);
    expect(validateOutputEnvelope(output).valid).toBe(true);
    expect(output.status).toBe('completed');
    expect(output.summary).not.toContain('<script>');
    const typeChanged = output.findings.find((f) => f.ruleId === 'FIELD_TYPE_CHANGED');
    expect(typeChanged).toBeDefined();
    expect(output.findings.some((f) => f.ruleId === 'CONSUMER_AFFECTED')).toBe(true);
  });
});

describe('runScenario · dependency-down', () => {
  it('returns DEPENDENCY_UNAVAILABLE without contacting any adapter', () => {
    const output = runScenario(dependencyDownFixture);
    expect(validateOutputEnvelope(output).valid).toBe(true);
    expect(output.status).toBe('failed');
    expect(output.findings[0].ruleId).toBe('DEPENDENCY_UNAVAILABLE');
  });
});

describe('runScenario · envelope-level validation', () => {
  it('fails fast on a malformed envelope before touching domain logic', () => {
    const output = runScenario({ nonsense: true });
    expect(output.status).toBe('failed');
    expect(output.findings[0].ruleId).toBe('INPUT_INVALID');
  });

  it('rejects a payload deeper than the configured limit', () => {
    let deep: unknown = 'leaf';
    for (let i = 0; i < 10; i += 1) deep = { nested: deep };
    const output = runScenario({
      schemaVersion: '1.0.0',
      scenarioId: 'too-deep',
      options: { deterministic: true },
      payload: { nested: deep },
    });
    expect(output.status).toBe('failed');
    expect(output.findings[0].ruleId).toBe('LIMIT_EXCEEDED');
  });
});
