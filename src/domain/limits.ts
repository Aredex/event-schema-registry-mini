/**
 * Límites de tamaño/profundidad/cantidad del motor de dominio.
 * Ver 08-seguridad-privacidad.md ("validación por JSON Schema; límites de
 * profundidad, tamaño, cantidad y tiempo") y 06-modelo-datos.md.
 */
export const LIMITS = {
  /** Campos máximos declarables en un EventJsonSchema. */
  MAX_SCHEMA_PROPERTIES: 50,
  /** Productores máximos por tipo de evento en un escenario. */
  MAX_PRODUCERS: 100,
  /** Consumidores máximos por tipo de evento en un escenario. */
  MAX_CONSUMERS: 100,
  /** Profundidad máxima aceptada al inspeccionar el payload de entrada. */
  MAX_PAYLOAD_DEPTH: 6,
  /** Hallazgos máximos visibles antes de truncar (contrato de salida). */
  MAX_FINDINGS: 1000,
  /** Presupuesto de tiempo "normal" antes de mostrar progreso (ms). */
  SOFT_TIME_BUDGET_MS: 500,
  /** Tamaño máximo de una exportación de catálogo, en bytes. */
  MAX_EXPORT_BYTES: 5 * 1024 * 1024,
  /** Longitud máxima de un string libre (nombre, descripción, nota). */
  MAX_TEXT_LENGTH: 500,
} as const;

export function measureDepth(value: unknown, current = 0): number {
  if (current > LIMITS.MAX_PAYLOAD_DEPTH + 5) {
    // corta pronto: ya excede el límite, no hace falta seguir midiendo con exactitud.
    return current;
  }
  if (value === null || typeof value !== 'object') {
    return current;
  }
  const entries = Array.isArray(value) ? value : Object.values(value);
  let max = current;
  for (const entry of entries) {
    const depth = measureDepth(entry, current + 1);
    if (depth > max) max = depth;
  }
  return max;
}
