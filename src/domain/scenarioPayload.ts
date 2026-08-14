import { LIMITS } from './limits';
import type { EventJsonSchema } from './types';

export interface ScenarioProducerInput {
  id?: string;
  name: string;
  producesVersion: string;
}

export interface ScenarioConsumerInput {
  id?: string;
  name: string;
  compatibleWith: string;
}

export interface ScenarioPayload {
  eventType: { id: string; name: string; description?: string };
  baseVersion: { version: string; schema: EventJsonSchema; notes?: string };
  candidateVersion: { version: string; schema: EventJsonSchema; notes?: string };
  producers: ScenarioProducerInput[];
  consumers: ScenarioConsumerInput[];
}

export interface PayloadIssue {
  path: string;
  message: string;
  kind: 'invalid' | 'limit';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function checkEventJsonSchemaShape(value: unknown, path: string, issues: PayloadIssue[]): value is EventJsonSchema {
  if (!isPlainObject(value)) {
    issues.push({ path, message: 'El schema debe ser un objeto.', kind: 'invalid' });
    return false;
  }
  if (value.type !== 'object') {
    issues.push({ path: `${path}/type`, message: 'schema.type debe ser "object".', kind: 'invalid' });
  }
  if (!isPlainObject(value.properties)) {
    issues.push({ path: `${path}/properties`, message: 'schema.properties debe ser un objeto.', kind: 'invalid' });
  }
  if (!Array.isArray(value.required)) {
    issues.push({ path: `${path}/required`, message: 'schema.required debe ser un array.', kind: 'invalid' });
  }
  if (typeof value.additionalProperties !== 'boolean') {
    issues.push({
      path: `${path}/additionalProperties`,
      message: 'schema.additionalProperties debe ser booleano.',
      kind: 'invalid',
    });
  }
  return issues.length === 0;
}

/** Valida la forma estructural del payload del escenario (no las reglas de negocio). */
export function validateScenarioPayload(payload: Record<string, unknown>): {
  issues: PayloadIssue[];
  parsed?: ScenarioPayload;
} {
  const issues: PayloadIssue[] = [];

  const eventType = payload.eventType;
  if (!isPlainObject(eventType)) {
    issues.push({ path: '/payload/eventType', message: 'eventType debe ser un objeto.', kind: 'invalid' });
  } else {
    if (!isNonEmptyString(eventType.id, 80)) {
      issues.push({ path: '/payload/eventType/id', message: 'eventType.id inválido.', kind: 'invalid' });
    }
    if (!isNonEmptyString(eventType.name, LIMITS.MAX_TEXT_LENGTH)) {
      issues.push({ path: '/payload/eventType/name', message: 'eventType.name inválido.', kind: 'invalid' });
    }
  }

  const baseVersion = payload.baseVersion;
  if (!isPlainObject(baseVersion)) {
    issues.push({ path: '/payload/baseVersion', message: 'baseVersion debe ser un objeto.', kind: 'invalid' });
  } else {
    if (!isNonEmptyString(baseVersion.version, 20)) {
      issues.push({ path: '/payload/baseVersion/version', message: 'baseVersion.version inválida.', kind: 'invalid' });
    }
    checkEventJsonSchemaShape(baseVersion.schema, '/payload/baseVersion/schema', issues);
  }

  const candidateVersion = payload.candidateVersion;
  if (!isPlainObject(candidateVersion)) {
    issues.push({ path: '/payload/candidateVersion', message: 'candidateVersion debe ser un objeto.', kind: 'invalid' });
  } else {
    if (!isNonEmptyString(candidateVersion.version, 20)) {
      issues.push({
        path: '/payload/candidateVersion/version',
        message: 'candidateVersion.version inválida.',
        kind: 'invalid',
      });
    }
    checkEventJsonSchemaShape(candidateVersion.schema, '/payload/candidateVersion/schema', issues);
  }

  const producers = payload.producers;
  if (!Array.isArray(producers)) {
    issues.push({ path: '/payload/producers', message: 'producers debe ser un array.', kind: 'invalid' });
  } else if (producers.length > LIMITS.MAX_PRODUCERS) {
    issues.push({
      path: '/payload/producers',
      message: `producers supera el máximo de ${LIMITS.MAX_PRODUCERS}.`,
      kind: 'limit',
    });
  } else {
    producers.forEach((producer, index) => {
      if (!isPlainObject(producer) || !isNonEmptyString(producer.name, LIMITS.MAX_TEXT_LENGTH)) {
        issues.push({ path: `/payload/producers/${index}/name`, message: 'producer.name inválido.', kind: 'invalid' });
      }
      if (!isPlainObject(producer) || !isNonEmptyString(producer.producesVersion, 20)) {
        issues.push({
          path: `/payload/producers/${index}/producesVersion`,
          message: 'producer.producesVersion inválida.',
          kind: 'invalid',
        });
      }
    });
  }

  const consumers = payload.consumers;
  if (!Array.isArray(consumers)) {
    issues.push({ path: '/payload/consumers', message: 'consumers debe ser un array.', kind: 'invalid' });
  } else if (consumers.length > LIMITS.MAX_CONSUMERS) {
    issues.push({
      path: '/payload/consumers',
      message: `consumers supera el máximo de ${LIMITS.MAX_CONSUMERS}.`,
      kind: 'limit',
    });
  } else {
    consumers.forEach((consumer, index) => {
      if (!isPlainObject(consumer) || !isNonEmptyString(consumer.name, LIMITS.MAX_TEXT_LENGTH)) {
        issues.push({ path: `/payload/consumers/${index}/name`, message: 'consumer.name inválido.', kind: 'invalid' });
      }
      if (!isPlainObject(consumer) || !isNonEmptyString(consumer.compatibleWith, 20)) {
        issues.push({
          path: `/payload/consumers/${index}/compatibleWith`,
          message: 'consumer.compatibleWith inválido.',
          kind: 'invalid',
        });
      }
    });
  }

  if (issues.length > 0) {
    return { issues };
  }

  return {
    issues: [],
    parsed: payload as unknown as ScenarioPayload,
  };
}
