import type { RunInput } from '../contracts/envelope';

/**
 * Fixture "adversarial": nombres y textos hostiles (HTML/script embebido,
 * intentos de contaminar `__proto__`, cambios de tipo reales) para probar
 * que el motor y la interfaz nunca ejecutan ni interpretan el contenido:
 * solo lo tratan como texto. Además incluye un cambio realmente incompatible
 * (tipo de campo modificado) para comprobar que los hallazgos siguen siendo
 * correctos con esta entrada.
 */
export const adversarialFixture: RunInput = {
  schemaVersion: '1.0.0',
  scenarioId: 'adversarial',
  options: { deterministic: true },
  payload: {
    eventType: {
      id: 'user-profile-updated',
      name: '<img src=x onerror=alert(1)>user.profile.updated',
    },
    baseVersion: {
      version: '1.0.0',
      notes: '"; DROP TABLE schema_versions; --',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['userId', 'displayName', 'age'],
        properties: {
          userId: { type: 'string' },
          displayName: { type: 'string' },
          age: { type: 'integer' },
          // Clave computada a propósito: una clave literal "__proto__" en un
          // objeto no crea una propiedad propia, altera el prototipo. Usamos
          // notación computada para probar de verdad una propiedad llamada
          // "__proto__" sin contaminar el prototipo del objeto en sí.
          ['__proto__']: { type: 'string' },
        },
      },
    },
    candidateVersion: {
      version: '2.0.0',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['userId', 'displayName'],
        properties: {
          userId: { type: 'string' },
          displayName: { type: 'string' },
          // age cambia de tipo: rompe compatibilidad de verdad.
          age: { type: 'string' },
          ['__proto__']: { type: 'string' },
        },
      },
    },
    producers: [{ name: '<script>alert("producer")</script>', producesVersion: '2.0.0' }],
    consumers: [
      {
        name: 'javascript:alert(document.cookie)//legacy-crm-sync',
        compatibleWith: '1.0.0',
      },
    ],
  },
};
