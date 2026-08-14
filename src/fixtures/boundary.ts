import type { RunInput } from '../contracts/envelope';
import { LIMITS } from '../domain/limits';
import type { EventJsonSchema } from '../domain/types';

function buildWideSchema(fieldCount: number): EventJsonSchema {
  const properties: EventJsonSchema['properties'] = {};
  const required: string[] = [];
  for (let i = 0; i < fieldCount; i += 1) {
    const name = `field${i}`;
    properties[name] = { type: 'string' };
    required.push(name);
  }
  return { type: 'object', additionalProperties: true, properties, required };
}

const schemaAtLimit = buildWideSchema(LIMITS.MAX_SCHEMA_PROPERTIES);

const consumersAtLimit = Array.from({ length: LIMITS.MAX_CONSUMERS }, (_, i) => ({
  name: `consumer-${i}`,
  compatibleWith: '1.0.0',
}));

/**
 * Fixture "boundary": el schema declara exactamente
 * `LIMITS.MAX_SCHEMA_PROPERTIES` campos y hay exactamente
 * `LIMITS.MAX_CONSUMERS` consumidores. Debe completarse con normalidad
 * (el límite es inclusivo); un campo más lo haría fallar con LIMIT_EXCEEDED.
 */
export const boundaryFixture: RunInput = {
  schemaVersion: '1.0.0',
  scenarioId: 'boundary',
  options: { deterministic: true },
  payload: {
    eventType: { id: 'telemetry-batch', name: 'telemetry.batch' },
    baseVersion: { version: '1.0.0', schema: schemaAtLimit },
    // La versión candidata reordena un campo pero mantiene el mismo tamaño,
    // por lo que sigue siendo compatible y sirve para probar el límite.
    candidateVersion: { version: '1.0.1', schema: schemaAtLimit },
    producers: [{ name: 'edge-collector', producesVersion: '1.0.1' }],
    consumers: consumersAtLimit,
  },
};
