import type { Finding } from '../contracts/envelope';
import { checkCompatibility } from './compatibility';
import { DomainError } from './errors';
import { createId } from './ids';
import type {
  AffectedConsumer,
  Catalog,
  ConsumerRecord,
  EventJsonSchema,
  SchemaVersionRecord,
} from './types';

const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const VALID_FIELD_TYPES = new Set(['string', 'number', 'integer', 'boolean', 'object', 'array']);

export function isValidSemver(version: string): boolean {
  return SEMVER_PATTERN.test(version);
}

/** Compara dos versiones semver (1 si a > b, -1 si a < b, 0 si iguales). */
export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export interface SchemaValidationIssue {
  path: string;
  message: string;
}

/** Valida la estructura de un EventJsonSchema (independiente de los datos que describe). */
export function validateEventSchema(schema: EventJsonSchema): SchemaValidationIssue[] {
  const issues: SchemaValidationIssue[] = [];

  if (schema.type !== 'object') {
    issues.push({ path: '/type', message: 'El schema raíz debe ser de tipo "object".' });
  }

  for (const [field, def] of Object.entries(schema.properties ?? {})) {
    if (!VALID_FIELD_TYPES.has(def.type)) {
      issues.push({ path: `/properties/${field}/type`, message: `Tipo desconocido "${def.type}".` });
    }
    if (def.enum) {
      if (def.type !== 'string') {
        issues.push({ path: `/properties/${field}/enum`, message: 'enum solo se admite en campos de tipo string.' });
      }
      if (def.enum.length === 0) {
        issues.push({ path: `/properties/${field}/enum`, message: 'enum no puede estar vacío si se declara.' });
      }
    }
  }

  const seen = new Set<string>();
  for (const field of schema.required ?? []) {
    if (seen.has(field)) {
      issues.push({ path: '/required', message: `Campo requerido duplicado: "${field}".` });
    }
    seen.add(field);
    if (!(field in (schema.properties ?? {}))) {
      issues.push({ path: '/required', message: `"${field}" está en required pero no en properties.` });
    }
  }

  return issues;
}

/** Cuenta de campos declarados en un schema (usada para el límite de tamaño). */
export function schemaFieldCount(schema: EventJsonSchema): number {
  return Object.keys(schema.properties ?? {}).length;
}

export function findLatestVersion(catalog: Catalog, eventTypeId: string): SchemaVersionRecord | undefined {
  const versions = catalog.schemaVersions.filter((v) => v.eventTypeId === eventTypeId);
  return versions.reduce<SchemaVersionRecord | undefined>((latest, current) => {
    if (!latest || compareSemver(current.version, latest.version) > 0) return current;
    return latest;
  }, undefined);
}

export function findVersion(
  catalog: Catalog,
  eventTypeId: string,
  version: string,
): SchemaVersionRecord | undefined {
  return catalog.schemaVersions.find((v) => v.eventTypeId === eventTypeId && v.version === version);
}

export interface PublishSchemaParams {
  eventTypeId: string;
  version: string;
  schema: EventJsonSchema;
  notes?: string;
}

export interface PublishSchemaOutcome {
  catalog: Catalog;
  version: SchemaVersionRecord;
  compatibility?: { result: 'compatible' | 'incompatible'; findings: Finding[]; baseVersion: string };
}

/**
 * `publishSchema(event, schema)` — registra una nueva versión de schema para
 * un tipo de evento existente. Si ya existe una versión previa, calcula la
 * compatibilidad backward automáticamente contra la más reciente.
 */
export function publishSchema(catalog: Catalog, params: PublishSchemaParams): PublishSchemaOutcome {
  const { eventTypeId, version, schema, notes = '' } = params;

  const eventType = catalog.eventTypes.find((e) => e.id === eventTypeId);
  if (!eventType) {
    throw new DomainError('INPUT_INVALID', `No existe el tipo de evento "${eventTypeId}".`, '/eventTypeId');
  }

  if (!isValidSemver(version)) {
    throw new DomainError('INPUT_INVALID', `"${version}" no es una versión semver válida (x.y.z).`, '/version');
  }

  if (findVersion(catalog, eventTypeId, version)) {
    throw new DomainError(
      'INPUT_INVALID',
      `La versión "${version}" ya existe para este tipo de evento (versiones duplicadas no están permitidas).`,
      '/version',
    );
  }

  const structuralIssues = validateEventSchema(schema);
  if (structuralIssues.length > 0) {
    throw new DomainError('INPUT_INVALID', structuralIssues.map((i) => i.message).join(' '), structuralIssues[0].path);
  }

  const record: SchemaVersionRecord = {
    id: createId('ver'),
    eventTypeId,
    version,
    schema,
    notes,
    createdAt: new Date().toISOString(),
  };

  const previous = findLatestVersion(catalog, eventTypeId);
  const nextCatalog: Catalog = {
    ...catalog,
    schemaVersions: [...catalog.schemaVersions, record],
  };

  if (!previous) {
    return { catalog: nextCatalog, version: record };
  }

  const report = checkCompatibility(previous.schema, schema);
  const checkRecord = {
    id: createId('chk'),
    eventTypeId,
    fromVersion: previous.version,
    toVersion: version,
    result: report.result,
    findings: report.findings,
    checkedAt: new Date().toISOString(),
  };

  return {
    catalog: { ...nextCatalog, checks: [...nextCatalog.checks, checkRecord] },
    version: record,
    compatibility: { result: report.result, findings: report.findings, baseVersion: previous.version },
  };
}

/**
 * `listAffectedConsumers()` — dado un tipo de evento y una versión candidata,
 * evalúa cada consumidor declarado contra la versión con la que fue
 * construido (`compatibleWith`) y devuelve solo los que quedarían rotos.
 */
export function listAffectedConsumers(
  catalog: Catalog,
  eventTypeId: string,
  candidateVersion: string,
): AffectedConsumer[] {
  return computeConsumerImpact(catalog, eventTypeId, candidateVersion).filter(
    (entry) => entry.result === 'incompatible',
  );
}

/** Variante que devuelve el impacto para todos los consumidores (afectados o no), útil para el grafo. */
export function computeConsumerImpact(
  catalog: Catalog,
  eventTypeId: string,
  candidateVersion: string,
): AffectedConsumer[] {
  const candidate = findVersion(catalog, eventTypeId, candidateVersion);
  if (!candidate) {
    throw new DomainError('INPUT_INVALID', `No existe la versión candidata "${candidateVersion}".`, '/candidateVersion');
  }

  const consumers = catalog.consumers.filter((c: ConsumerRecord) => c.eventTypeId === eventTypeId);
  return consumers.map((consumer) => {
    const baseline = findVersion(catalog, eventTypeId, consumer.compatibleWith);
    if (!baseline) {
      return {
        consumer,
        result: 'incompatible' as const,
        findings: [
          {
            ruleId: 'CONSUMER_BASELINE_MISSING',
            severity: 'error' as const,
            message: `El consumidor "${consumer.name}" declara compatibilidad con una versión inexistente ("${consumer.compatibleWith}").`,
            evidencePath: `/consumers/${consumer.id}/compatibleWith`,
            suggestion: 'Actualiza el consumidor para referenciar una versión publicada.',
          },
        ],
      };
    }
    if (baseline.version === candidate.version) {
      return { consumer, result: 'compatible' as const, findings: [] };
    }
    const report = checkCompatibility(baseline.schema, candidate.schema);
    return { consumer, result: report.result, findings: report.findings };
  });
}
