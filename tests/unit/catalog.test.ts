import { describe, expect, it } from 'vitest';
import {
  compareSemver,
  computeConsumerImpact,
  findLatestVersion,
  isValidSemver,
  listAffectedConsumers,
  publishSchema,
  validateEventSchema,
} from '../../src/domain/catalog';
import { DomainError } from '../../src/domain/errors';
import type { Catalog, EventJsonSchema } from '../../src/domain/types';
import { emptyCatalog } from '../../src/domain/types';

function baseCatalog(): Catalog {
  return {
    ...emptyCatalog(),
    eventTypes: [{ id: 'order-created', name: 'order.created', description: '', createdAt: 'now' }],
  };
}

const schemaV1: EventJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['orderId'],
  properties: { orderId: { type: 'string' } },
};

describe('semver helpers', () => {
  it('validates semver strings', () => {
    expect(isValidSemver('1.0.0')).toBe(true);
    expect(isValidSemver('1.0')).toBe(false);
    expect(isValidSemver('v1.0.0')).toBe(false);
  });

  it('compares semver versions', () => {
    expect(compareSemver('1.1.0', '1.0.9')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '2.0.0')).toBe(-1);
  });
});

describe('validateEventSchema', () => {
  it('accepts a well-formed schema', () => {
    expect(validateEventSchema(schemaV1)).toHaveLength(0);
  });

  it('rejects a required field missing from properties', () => {
    const issues = validateEventSchema({
      type: 'object',
      additionalProperties: false,
      required: ['missing'],
      properties: {},
    });
    expect(issues.length).toBeGreaterThan(0);
  });

  it('rejects enum on a non-string field', () => {
    const issues = validateEventSchema({
      type: 'object',
      additionalProperties: false,
      required: [],
      properties: { count: { type: 'number', enum: ['1'] } },
    });
    expect(issues.some((i) => i.message.includes('enum'))).toBe(true);
  });
});

describe('publishSchema', () => {
  it('publishes a first version without computing compatibility', () => {
    const result = publishSchema(baseCatalog(), { eventTypeId: 'order-created', version: '1.0.0', schema: schemaV1 });
    expect(result.compatibility).toBeUndefined();
    expect(findLatestVersion(result.catalog, 'order-created')?.version).toBe('1.0.0');
  });

  it('rejects duplicate versions', () => {
    const withV1 = publishSchema(baseCatalog(), {
      eventTypeId: 'order-created',
      version: '1.0.0',
      schema: schemaV1,
    }).catalog;
    expect(() =>
      publishSchema(withV1, { eventTypeId: 'order-created', version: '1.0.0', schema: schemaV1 }),
    ).toThrow(DomainError);
  });

  it('rejects an unknown event type', () => {
    expect(() =>
      publishSchema(emptyCatalog(), { eventTypeId: 'missing', version: '1.0.0', schema: schemaV1 }),
    ).toThrow(DomainError);
  });

  it('computes compatibility automatically against the previous latest version', () => {
    const withV1 = publishSchema(baseCatalog(), {
      eventTypeId: 'order-created',
      version: '1.0.0',
      schema: schemaV1,
    }).catalog;
    const breakingSchema: EventJsonSchema = { type: 'object', additionalProperties: false, required: [], properties: {} };
    const result = publishSchema(withV1, { eventTypeId: 'order-created', version: '2.0.0', schema: breakingSchema });
    expect(result.compatibility?.result).toBe('incompatible');
  });
});

describe('listAffectedConsumers / computeConsumerImpact', () => {
  it('reports no affected consumers for a compatible change', () => {
    let catalog = publishSchema(baseCatalog(), {
      eventTypeId: 'order-created',
      version: '1.0.0',
      schema: schemaV1,
    }).catalog;
    catalog = {
      ...catalog,
      consumers: [{ id: 'c1', eventTypeId: 'order-created', name: 'billing', compatibleWith: '1.0.0' }],
    };
    const compatibleV2: EventJsonSchema = {
      type: 'object',
      additionalProperties: false,
      required: ['orderId'],
      properties: { orderId: { type: 'string' }, note: { type: 'string' } },
    };
    catalog = publishSchema(catalog, { eventTypeId: 'order-created', version: '1.1.0', schema: compatibleV2 }).catalog;

    expect(listAffectedConsumers(catalog, 'order-created', '1.1.0')).toHaveLength(0);
    expect(computeConsumerImpact(catalog, 'order-created', '1.1.0')).toHaveLength(1);
  });

  it('reports affected consumers for a breaking change', () => {
    let catalog = publishSchema(baseCatalog(), {
      eventTypeId: 'order-created',
      version: '1.0.0',
      schema: schemaV1,
    }).catalog;
    catalog = {
      ...catalog,
      consumers: [{ id: 'c1', eventTypeId: 'order-created', name: 'billing', compatibleWith: '1.0.0' }],
    };
    const breakingV2: EventJsonSchema = { type: 'object', additionalProperties: false, required: [], properties: {} };
    catalog = publishSchema(catalog, { eventTypeId: 'order-created', version: '2.0.0', schema: breakingV2 }).catalog;

    const affected = listAffectedConsumers(catalog, 'order-created', '2.0.0');
    expect(affected).toHaveLength(1);
    expect(affected[0].consumer.name).toBe('billing');
  });
});
