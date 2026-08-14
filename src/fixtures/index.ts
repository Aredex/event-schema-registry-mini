import type { RunInput } from '../contracts/envelope';
import { adversarialFixture } from './adversarial';
import { boundaryFixture } from './boundary';
import { dependencyDownFixture } from './dependencyDown';
import { happyPathFixture } from './happyPath';
import { invalidInputFixture } from './invalidInput';

export interface ScenarioMeta {
  id: string;
  label: string;
  description: string;
  input: RunInput;
}

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'happy-path',
    label: 'Caso feliz',
    description: 'Versión candidata compatible: añade un campo opcional, ningún consumidor se rompe.',
    input: happyPathFixture,
  },
  {
    id: 'invalid-input',
    label: 'Entrada inválida',
    description: 'El schema candidato referencia un campo requerido inexistente y un enum mal tipado.',
    input: invalidInputFixture,
  },
  {
    id: 'boundary',
    label: 'Límite exacto',
    description: `Exactamente en el límite: ${boundaryFixture.payload.consumers instanceof Array ? boundaryFixture.payload.consumers.length : 0} consumidores y 50 campos.`,
    input: boundaryFixture,
  },
  {
    id: 'adversarial',
    label: 'Entrada hostil',
    description: 'Nombres con HTML/script embebido y un cambio de tipo real; se tratan siempre como texto.',
    input: adversarialFixture,
  },
  {
    id: 'dependency-down',
    label: 'Adaptador caído',
    description: 'Pide el modo real (no determinista); el kill switch lo bloquea y sugiere el modo local.',
    input: dependencyDownFixture,
  },
];

export function getScenario(id: string): ScenarioMeta | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export { adversarialFixture, boundaryFixture, dependencyDownFixture, happyPathFixture, invalidInputFixture };
