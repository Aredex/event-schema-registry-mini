import { readFileSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { validateInputEnvelope, validateOutputEnvelope } from '../../src/contracts/validate';
import { runScenario } from '../../src/domain/runner';
import { SCENARIOS } from '../../src/fixtures';

/**
 * `ajv` se usa EXCLUSIVAMENTE aquí, en tests, para comprobar que el
 * validador manual de `src/contracts/validate.ts` no diverge de
 * `contracts/*.schema.json` (fuente de verdad). Nunca se importa `ajv` en
 * código de runtime del navegador/worker: `ajv.compile()` genera código con
 * `new Function(...)`, incompatible con la CSP estricta del proyecto
 * (sin `unsafe-eval`).
 */

const contractsDir = path.resolve(__dirname, '../../contracts');
const inputSchema = JSON.parse(readFileSync(path.join(contractsDir, 'input.schema.json'), 'utf-8'));
const outputSchema = JSON.parse(readFileSync(path.join(contractsDir, 'output.schema.json'), 'utf-8'));

const ajv = new Ajv2020({ strict: true });
const validateInputAjv = ajv.compile(inputSchema);
const validateOutputAjv = ajv.compile(outputSchema);

describe('contract · input.schema.json / output.schema.json are valid JSON Schema', () => {
  it('compiles both schemas without error', () => {
    expect(typeof validateInputAjv).toBe('function');
    expect(typeof validateOutputAjv).toBe('function');
  });
});

describe('contract · manual validator matches ajv for every fixture input', () => {
  for (const scenario of SCENARIOS) {
    it(`${scenario.id}: ajv and the manual validator agree (valid)`, () => {
      const manual = validateInputEnvelope(scenario.input);
      const ajvValid = validateInputAjv(scenario.input);
      expect(manual.valid).toBe(true);
      expect(ajvValid).toBe(true);
    });
  }

  it('ajv and the manual validator agree on a malformed input (invalid)', () => {
    const bad = { schemaVersion: '1.0.0', scenarioId: 'Not Valid', payload: {}, options: { deterministic: true } };
    const manual = validateInputEnvelope(bad);
    const ajvValid = validateInputAjv(bad);
    expect(manual.valid).toBe(false);
    expect(ajvValid).toBe(false);
  });
});

describe('contract · runScenario output matches ajv for every fixture', () => {
  for (const scenario of SCENARIOS) {
    it(`${scenario.id}: output satisfies output.schema.json`, () => {
      const output = runScenario(scenario.input);
      const manual = validateOutputEnvelope(output);
      const ajvValid = validateOutputAjv(output);
      expect(manual.valid).toBe(true);
      expect(ajvValid).toBe(true);
    });
  }
});

describe('contract · versioning', () => {
  it('every fixture declares contract schemaVersion 1.0.0', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.input.schemaVersion).toBe('1.0.0');
    }
  });
});
