import type { RunInput } from '../contracts/envelope';

/**
 * Fixture "happy-path": versión candidata compatible. Añade un campo
 * opcional nuevo; ningún consumidor se ve afectado.
 */
export const happyPathFixture: RunInput = {
  schemaVersion: '1.0.0',
  scenarioId: 'happy-path',
  options: { deterministic: true },
  payload: {
    eventType: {
      id: 'order-created',
      name: 'order.created',
      description: 'Evento emitido cuando un pedido se confirma en checkout.',
    },
    baseVersion: {
      version: '1.0.0',
      notes: 'Versión inicial publicada por el equipo de checkout.',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['orderId', 'customerId', 'amount', 'currency'],
        properties: {
          orderId: { type: 'string' },
          customerId: { type: 'string' },
          amount: { type: 'number' },
          currency: { type: 'string', enum: ['USD', 'EUR'] },
        },
      },
    },
    candidateVersion: {
      version: '1.1.0',
      notes: 'Añade un código de descuento opcional.',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['orderId', 'customerId', 'amount', 'currency'],
        properties: {
          orderId: { type: 'string' },
          customerId: { type: 'string' },
          amount: { type: 'number' },
          currency: { type: 'string', enum: ['USD', 'EUR'] },
          discountCode: { type: 'string' },
        },
      },
    },
    producers: [{ name: 'checkout-service', producesVersion: '1.1.0' }],
    consumers: [
      { name: 'billing-service', compatibleWith: '1.0.0' },
      { name: 'analytics-pipeline', compatibleWith: '1.0.0' },
    ],
  },
};
