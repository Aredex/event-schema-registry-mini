import type { RunInput } from '../contracts/envelope';
import type { EventJsonSchema, FieldType } from '../domain/types';
import type { ScenarioConsumerInput, ScenarioPayload, ScenarioProducerInput } from '../domain/scenarioPayload';

export interface DraftScenario {
  scenarioId: string;
  deterministic: boolean;
  eventType: { id: string; name: string; description: string };
  baseVersion: { version: string; schema: EventJsonSchema; notes: string };
  candidateVersion: { version: string; schema: EventJsonSchema; notes: string };
  producers: ScenarioProducerInput[];
  consumers: ScenarioConsumerInput[];
}

export function draftFromFixtureInput(input: RunInput): DraftScenario {
  const payload = input.payload as unknown as ScenarioPayload;
  return {
    scenarioId: input.scenarioId,
    deterministic: input.options.deterministic,
    eventType: {
      id: payload.eventType.id,
      name: payload.eventType.name,
      description: payload.eventType.description ?? '',
    },
    baseVersion: {
      version: payload.baseVersion.version,
      schema: cloneSchema(payload.baseVersion.schema),
      notes: payload.baseVersion.notes ?? '',
    },
    candidateVersion: {
      version: payload.candidateVersion.version,
      schema: cloneSchema(payload.candidateVersion.schema),
      notes: payload.candidateVersion.notes ?? '',
    },
    producers: payload.producers.map((p) => ({ ...p })),
    consumers: payload.consumers.map((c) => ({ ...c })),
  };
}

export function cloneSchema(schema: EventJsonSchema): EventJsonSchema {
  return {
    type: schema.type,
    additionalProperties: schema.additionalProperties,
    required: [...schema.required],
    properties: Object.fromEntries(
      Object.entries(schema.properties).map(([name, def]) => [
        name,
        { type: def.type, enum: def.enum ? [...def.enum] : undefined, description: def.description },
      ]),
    ),
  };
}

export function draftToRunInput(draft: DraftScenario): RunInput {
  const payload: ScenarioPayload = {
    eventType: draft.eventType,
    baseVersion: draft.baseVersion,
    candidateVersion: draft.candidateVersion,
    producers: draft.producers,
    consumers: draft.consumers,
  };
  return {
    schemaVersion: '1.0.0',
    scenarioId: draft.scenarioId,
    options: { deterministic: draft.deterministic },
    payload: payload as unknown as Record<string, unknown>,
  };
}

export const FIELD_TYPES: FieldType[] = ['string', 'number', 'integer', 'boolean', 'object', 'array'];

export function addFieldToSchema(schema: EventJsonSchema, name: string): EventJsonSchema {
  if (!name || schema.properties[name]) return schema;
  return {
    ...schema,
    properties: { ...schema.properties, [name]: { type: 'string' } },
  };
}

export function removeFieldFromSchema(schema: EventJsonSchema, name: string): EventJsonSchema {
  const { [name]: _removed, ...rest } = schema.properties;
  return {
    ...schema,
    properties: rest,
    required: schema.required.filter((f) => f !== name),
  };
}

export function updateFieldType(schema: EventJsonSchema, name: string, type: FieldType): EventJsonSchema {
  const current = schema.properties[name];
  if (!current) return schema;
  return {
    ...schema,
    properties: {
      ...schema.properties,
      [name]: { ...current, type, enum: type === 'string' ? current.enum : undefined },
    },
  };
}

export function updateFieldEnum(schema: EventJsonSchema, name: string, enumCsv: string): EventJsonSchema {
  const current = schema.properties[name];
  if (!current) return schema;
  const values = enumCsv
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
  return {
    ...schema,
    properties: { ...schema.properties, [name]: { ...current, enum: values.length > 0 ? values : undefined } },
  };
}

export function toggleFieldRequired(schema: EventJsonSchema, name: string, required: boolean): EventJsonSchema {
  const withoutField = schema.required.filter((f) => f !== name);
  return { ...schema, required: required ? [...withoutField, name] : withoutField };
}
