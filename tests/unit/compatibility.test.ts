import { describe, expect, it } from 'vitest';
import { checkCompatibility, RULE_IDS } from '../../src/domain/compatibility';
import type { EventJsonSchema } from '../../src/domain/types';

function schema(partial: Partial<EventJsonSchema>): EventJsonSchema {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {},
    required: [],
    ...partial,
  };
}

describe('checkCompatibility', () => {
  it('is compatible when nothing changes', () => {
    const base = schema({
      properties: { id: { type: 'string' } },
      required: ['id'],
    });
    const result = checkCompatibility(base, base);
    expect(result.result).toBe('compatible');
    expect(result.findings).toHaveLength(0);
  });

  it('flags a removed required field as critical (REQUIRED_FIELD_REMOVED)', () => {
    const base = schema({ properties: { id: { type: 'string' } }, required: ['id'] });
    const next = schema({ properties: {}, required: [] });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('incompatible');
    expect(result.findings.map((f) => f.ruleId)).toContain(RULE_IDS.REQUIRED_FIELD_REMOVED);
    expect(result.findings[0].severity).toBe('critical');
  });

  it('flags a field type change as critical (FIELD_TYPE_CHANGED)', () => {
    const base = schema({ properties: { amount: { type: 'number' } }, required: ['amount'] });
    const next = schema({ properties: { amount: { type: 'string' } }, required: ['amount'] });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('incompatible');
    expect(result.findings.map((f) => f.ruleId)).toContain(RULE_IDS.FIELD_TYPE_CHANGED);
  });

  it('flags a removed enum value as error (ENUM_VALUE_REMOVED)', () => {
    const base = schema({
      properties: { currency: { type: 'string', enum: ['USD', 'EUR'] } },
      required: ['currency'],
    });
    const next = schema({
      properties: { currency: { type: 'string', enum: ['USD'] } },
      required: ['currency'],
    });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('incompatible');
    const finding = result.findings.find((f) => f.ruleId === RULE_IDS.ENUM_VALUE_REMOVED);
    expect(finding?.message).toContain('EUR');
  });

  it('flags a new required field as error (NEW_REQUIRED_FIELD)', () => {
    const base = schema({ properties: { id: { type: 'string' } }, required: ['id'] });
    const next = schema({
      properties: { id: { type: 'string' }, tenantId: { type: 'string' } },
      required: ['id', 'tenantId'],
    });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('incompatible');
    expect(result.findings.map((f) => f.ruleId)).toContain(RULE_IDS.NEW_REQUIRED_FIELD);
  });

  it('treats adding an optional field as safe (FIELD_ADDED, info)', () => {
    const base = schema({ properties: { id: { type: 'string' } }, required: ['id'] });
    const next = schema({
      properties: { id: { type: 'string' }, note: { type: 'string' } },
      required: ['id'],
    });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('compatible');
    const finding = result.findings.find((f) => f.ruleId === RULE_IDS.FIELD_ADDED);
    expect(finding?.severity).toBe('info');
  });

  it('treats relaxing a required field to optional as safe (FIELD_RELAXED, info)', () => {
    const base = schema({ properties: { id: { type: 'string' } }, required: ['id'] });
    const next = schema({ properties: { id: { type: 'string' } }, required: [] });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('compatible');
    expect(result.findings.map((f) => f.ruleId)).toContain(RULE_IDS.FIELD_RELAXED);
  });

  it('treats adding an enum value as safe (ENUM_VALUE_ADDED, info)', () => {
    const base = schema({ properties: { status: { type: 'string', enum: ['open'] } }, required: [] });
    const next = schema({ properties: { status: { type: 'string', enum: ['open', 'closed'] } }, required: [] });
    const result = checkCompatibility(base, next);
    expect(result.result).toBe('compatible');
    expect(result.findings.map((f) => f.ruleId)).toContain(RULE_IDS.ENUM_VALUE_ADDED);
  });

  it('warns when additionalProperties is restricted and old fields would be dropped', () => {
    const base = schema({ properties: { id: { type: 'string' } }, required: [], additionalProperties: true });
    const next = schema({ properties: {}, required: [], additionalProperties: false });
    const result = checkCompatibility(base, next);
    const finding = result.findings.find((f) => f.ruleId === RULE_IDS.ADDITIONAL_PROPERTIES_RESTRICTED);
    expect(finding?.severity).toBe('warning');
    // Un warning por sí solo no vuelve incompatible el resultado si no hay error/critical adicional,
    // salvo que además se elimine el campo requerido; aquí "id" no era requerido.
  });
});
