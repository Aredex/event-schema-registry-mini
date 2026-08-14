import type { RunInput } from '../contracts/envelope';
import { happyPathFixture } from './happyPath';

/**
 * Fixture "dependency-down": pide el modo "real" (no determinista). El
 * adaptador externo está siempre desactivado por kill switch (ver
 * `src/domain/runner.ts`), así que el motor debe responder con
 * DEPENDENCY_UNAVAILABLE y sugerir volver al modo determinista, sin
 * intentar ninguna llamada de red.
 */
export const dependencyDownFixture: RunInput = {
  ...happyPathFixture,
  scenarioId: 'dependency-down',
  options: { deterministic: false },
};
