import { computeConsumerImpact, findVersion, publishSchema } from './catalog';
import { createId } from './ids';
import type { ScenarioPayload } from './scenarioPayload';
import type { AffectedConsumer, Catalog } from './types';

export interface ApplyScenarioResult {
  catalog: Catalog;
  impact: AffectedConsumer[];
}

/**
 * Aplica un escenario ya validado sobre el catálogo persistente de la app
 * (distinto del catálogo efímero que arma `runScenario` para producir la
 * envolvente de salida del contrato). Acumula historial: cada ejecución
 * añade el tipo de evento, sus versiones, productores y consumidores al
 * registro visible, en vez de sustituirlo.
 */
export function applyScenarioToCatalog(catalog: Catalog, scenario: ScenarioPayload): ApplyScenarioResult {
  let next = catalog;

  if (!next.eventTypes.some((e) => e.id === scenario.eventType.id)) {
    next = {
      ...next,
      eventTypes: [
        ...next.eventTypes,
        {
          id: scenario.eventType.id,
          name: scenario.eventType.name,
          description: scenario.eventType.description ?? '',
          createdAt: new Date().toISOString(),
        },
      ],
    };
  }

  if (!findVersion(next, scenario.eventType.id, scenario.baseVersion.version)) {
    next = publishSchema(next, {
      eventTypeId: scenario.eventType.id,
      version: scenario.baseVersion.version,
      schema: scenario.baseVersion.schema,
      notes: scenario.baseVersion.notes,
    }).catalog;
  }

  const existingConsumerKey = (eventTypeId: string, name: string) => `${eventTypeId}::${name}`;
  const existingKeys = new Set(next.consumers.map((c) => existingConsumerKey(c.eventTypeId, c.name)));
  const newConsumers = scenario.consumers
    .filter((c) => !existingKeys.has(existingConsumerKey(scenario.eventType.id, c.name)))
    .map((c) => ({
      id: c.id ?? createId('consumer'),
      eventTypeId: scenario.eventType.id,
      name: c.name,
      compatibleWith: c.compatibleWith,
    }));
  if (newConsumers.length > 0) {
    next = { ...next, consumers: [...next.consumers, ...newConsumers] };
  }

  const existingProducerKeys = new Set(next.producers.map((p) => existingConsumerKey(p.eventTypeId, p.name)));
  const newProducers = scenario.producers
    .filter((p) => !existingProducerKeys.has(existingConsumerKey(scenario.eventType.id, p.name)))
    .map((p) => ({
      id: p.id ?? createId('producer'),
      eventTypeId: scenario.eventType.id,
      name: p.name,
      producesVersion: p.producesVersion,
    }));
  if (newProducers.length > 0) {
    next = { ...next, producers: [...next.producers, ...newProducers] };
  }

  if (!findVersion(next, scenario.eventType.id, scenario.candidateVersion.version)) {
    next = publishSchema(next, {
      eventTypeId: scenario.eventType.id,
      version: scenario.candidateVersion.version,
      schema: scenario.candidateVersion.schema,
      notes: scenario.candidateVersion.notes,
    }).catalog;
  }

  const impact = computeConsumerImpact(next, scenario.eventType.id, scenario.candidateVersion.version);

  return { catalog: next, impact };
}
