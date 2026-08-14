let counter = 0;

/**
 * Genera un id estable y legible. Usa crypto.randomUUID cuando está
 * disponible (navegador/worker modernos); si no, cae a un contador +
 * timestamp determinista para entornos de test.
 */
export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}
