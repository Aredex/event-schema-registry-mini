import type { RunInput } from '../contracts/envelope';

/**
 * Fixture "invalid-input": el schema candidato referencia un campo requerido
 * que no está declarado y usa un enum sobre un campo no-string. Debe
 * producir varios hallazgos INPUT_INVALID con paths distintos y ningún
 * resultado parcial de compatibilidad (el motor no debe llegar a calcularla).
 */
export const invalidInputFixture: RunInput = {
  schemaVersion: '1.0.0',
  scenarioId: 'invalid-input',
  options: { deterministic: true },
  payload: {
    eventType: {
      id: 'shipment-updated',
      name: 'shipment.updated',
    },
    baseVersion: {
      version: '1.0.0',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['shipmentId', 'status'],
        properties: {
          shipmentId: { type: 'string' },
          status: { type: 'string', enum: ['pending', 'in_transit', 'delivered'] },
        },
      },
    },
    candidateVersion: {
      version: '1.1.0',
      schema: {
        type: 'object',
        additionalProperties: false,
        // "carrierEtaMinutes" está en required pero no se declara en properties.
        required: ['shipmentId', 'status', 'carrierEtaMinutes'],
        properties: {
          shipmentId: { type: 'string' },
          // enum sobre un campo numérico: no permitido en este subconjunto de JSON Schema.
          status: { type: 'number', enum: ['pending', 'in_transit', 'delivered'] },
        },
      },
    },
    producers: [{ name: 'logistics-service', producesVersion: '1.1.0' }],
    consumers: [{ name: 'notifications-service', compatibleWith: '1.0.0' }],
  },
};
