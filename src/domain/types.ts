import type { Finding } from '../contracts/envelope';

export type FieldType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';

export interface FieldDef {
  type: FieldType;
  /** Solo relevante para campos de tipo "string": restringe los valores admitidos. */
  enum?: string[];
  description?: string;
}

/**
 * Subconjunto deliberadamente pequeño de JSON Schema (draft 2020-12) usado
 * para describir el payload de un evento. Cubre lo suficiente para
 * demostrar reglas de compatibilidad backward sin implementar el
 * estándar completo (ver 05-arquitectura-tecnica.md).
 */
export interface EventJsonSchema {
  type: 'object';
  properties: Record<string, FieldDef>;
  required: string[];
  additionalProperties: boolean;
}

export interface EventTypeRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface SchemaVersionRecord {
  id: string;
  eventTypeId: string;
  version: string;
  schema: EventJsonSchema;
  notes: string;
  createdAt: string;
}

export interface ProducerRecord {
  id: string;
  eventTypeId: string;
  name: string;
  producesVersion: string;
}

export interface ConsumerRecord {
  id: string;
  eventTypeId: string;
  name: string;
  /** Versión de schema contra la que este consumidor fue construido/probado. */
  compatibleWith: string;
}

export type CompatibilityResult = 'compatible' | 'incompatible';

export interface CompatibilityCheckRecord {
  id: string;
  eventTypeId: string;
  fromVersion: string;
  toVersion: string;
  result: CompatibilityResult;
  findings: Finding[];
  checkedAt: string;
}

export interface Catalog {
  eventTypes: EventTypeRecord[];
  schemaVersions: SchemaVersionRecord[];
  producers: ProducerRecord[];
  consumers: ConsumerRecord[];
  checks: CompatibilityCheckRecord[];
}

export function emptyCatalog(): Catalog {
  return { eventTypes: [], schemaVersions: [], producers: [], consumers: [], checks: [] };
}

export interface AffectedConsumer {
  consumer: ConsumerRecord;
  result: CompatibilityResult;
  findings: Finding[];
}
