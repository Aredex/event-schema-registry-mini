import type { Finding, RunInput, RunOutput } from '../contracts/envelope';
import { validateInputEnvelope } from '../contracts/validate';
import { computeConsumerImpact, publishSchema, schemaFieldCount, validateEventSchema } from './catalog';
import { DomainError } from './errors';
import { createId } from './ids';
import { LIMITS, measureDepth } from './limits';
import { validateScenarioPayload } from './scenarioPayload';
import type { Catalog, ConsumerRecord } from './types';
import { emptyCatalog } from './types';

export const RULES_VERSION = '1.0.0';

/**
 * Kill switch del adaptador "real" opcional (ver 08-seguridad-privacidad.md
 * y ADR-004). Permanece deshabilitado por defecto: nunca contacta un
 * servicio de terceros. Solo existe para demostrar el fallback determinista
 * cuando `options.deterministic` es `false`.
 */
export const REAL_ADAPTER_ENABLED = false;

function failed(scenarioId: string, findings: Finding[], summary: string): RunOutput {
  return {
    schemaVersion: '1.0.0',
    runId: createId('run'),
    status: 'failed',
    summary,
    findings,
    evidence: { rulesVersion: RULES_VERSION, scenarioId },
  };
}

/**
 * Motor de dominio determinista. Recibe la envolvente de entrada (contracts
 * input.schema.json) y produce la envolvente de salida (contracts
 * output.schema.json), aplicando: validación de contrato, límites,
 * publicación de la versión candidata, cálculo de compatibilidad backward y
 * grafo de impacto sobre los consumidores declarados.
 *
 * Función pura y síncrona: la cancelación y el estado "procesando" los
 * gestiona el llamador (Web Worker) alrededor de esta función.
 */
export function runScenario(rawInput: unknown): RunOutput {
  const envelopeCheck = validateInputEnvelope(rawInput);
  if (!envelopeCheck.valid) {
    const scenarioId =
      isRecord(rawInput) && typeof rawInput.scenarioId === 'string' ? rawInput.scenarioId : 'unknown';
    return failed(
      scenarioId,
      envelopeCheck.errors.map((e) => ({
        ruleId: 'INPUT_INVALID',
        severity: 'critical',
        message: e.message,
        evidencePath: e.path,
      })),
      'La entrada no cumple el contrato esperado.',
    );
  }

  const input = rawInput as RunInput;
  const { scenarioId, payload, options } = input;

  const depth = measureDepth(payload);
  if (depth > LIMITS.MAX_PAYLOAD_DEPTH) {
    return failed(
      scenarioId,
      [
        {
          ruleId: 'LIMIT_EXCEEDED',
          severity: 'critical',
          message: `El payload tiene una profundidad de ${depth}; el máximo permitido es ${LIMITS.MAX_PAYLOAD_DEPTH}.`,
          evidencePath: '/payload',
          suggestion: 'Reduce el anidamiento del payload y vuelve a ejecutar.',
        },
      ],
      'Entrada demasiado profunda o compleja.',
    );
  }

  if (!options.deterministic && !REAL_ADAPTER_ENABLED) {
    return failed(
      scenarioId,
      [
        {
          ruleId: 'DEPENDENCY_UNAVAILABLE',
          severity: 'error',
          message: 'El adaptador real está desactivado (kill switch). No hay integración externa en esta demo.',
          evidencePath: '/options/deterministic',
          suggestion: 'Vuelve a ejecutar con options.deterministic = true para usar el modo local.',
        },
      ],
      'Dependencia externa no disponible; usa el modo determinista.',
    );
  }

  const shapeCheck = validateScenarioPayload(payload);
  if (shapeCheck.issues.length > 0 || !shapeCheck.parsed) {
    const hasLimitIssue = shapeCheck.issues.some((i) => i.kind === 'limit');
    return failed(
      scenarioId,
      shapeCheck.issues.map((i) => ({
        ruleId: i.kind === 'limit' ? 'LIMIT_EXCEEDED' : 'INPUT_INVALID',
        severity: 'critical',
        message: i.message,
        evidencePath: i.path,
      })),
      hasLimitIssue ? 'La entrada excede los límites permitidos.' : 'La entrada no cumple la forma esperada.',
    );
  }

  const scenario = shapeCheck.parsed;

  const sizeIssues: Finding[] = [];
  if (schemaFieldCount(scenario.baseVersion.schema) > LIMITS.MAX_SCHEMA_PROPERTIES) {
    sizeIssues.push({
      ruleId: 'LIMIT_EXCEEDED',
      severity: 'critical',
      message: `baseVersion.schema declara más de ${LIMITS.MAX_SCHEMA_PROPERTIES} campos.`,
      evidencePath: '/payload/baseVersion/schema/properties',
    });
  }
  if (schemaFieldCount(scenario.candidateVersion.schema) > LIMITS.MAX_SCHEMA_PROPERTIES) {
    sizeIssues.push({
      ruleId: 'LIMIT_EXCEEDED',
      severity: 'critical',
      message: `candidateVersion.schema declara más de ${LIMITS.MAX_SCHEMA_PROPERTIES} campos.`,
      evidencePath: '/payload/candidateVersion/schema/properties',
    });
  }
  if (sizeIssues.length > 0) {
    return failed(scenarioId, sizeIssues, 'La entrada excede los límites permitidos.');
  }

  const structuralIssues = [
    ...validateEventSchema(scenario.baseVersion.schema).map((i) => ({
      ...i,
      path: `/payload/baseVersion/schema${i.path}`,
    })),
    ...validateEventSchema(scenario.candidateVersion.schema).map((i) => ({
      ...i,
      path: `/payload/candidateVersion/schema${i.path}`,
    })),
  ];
  if (scenario.candidateVersion.version === scenario.baseVersion.version) {
    structuralIssues.push({
      path: '/payload/candidateVersion/version',
      message: 'La versión candidata coincide con la versión base; las versiones duplicadas no están permitidas.',
    });
  }
  if (structuralIssues.length > 0) {
    return failed(
      scenarioId,
      structuralIssues.map((i) => ({
        ruleId: 'INPUT_INVALID',
        severity: 'critical' as const,
        message: i.message,
        evidencePath: i.path,
      })),
      'El schema declarado no es válido.',
    );
  }

  try {
    let catalog: Catalog = emptyCatalog();
    catalog = {
      ...catalog,
      eventTypes: [
        {
          id: scenario.eventType.id,
          name: scenario.eventType.name,
          description: scenario.eventType.description ?? '',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    const basePublish = publishSchema(catalog, {
      eventTypeId: scenario.eventType.id,
      version: scenario.baseVersion.version,
      schema: scenario.baseVersion.schema,
      notes: scenario.baseVersion.notes,
    });
    catalog = basePublish.catalog;

    const consumers: ConsumerRecord[] = scenario.consumers.map((c) => ({
      id: c.id ?? createId('consumer'),
      eventTypeId: scenario.eventType.id,
      name: c.name,
      compatibleWith: c.compatibleWith,
    }));
    catalog = { ...catalog, consumers };

    const candidatePublish = publishSchema(catalog, {
      eventTypeId: scenario.eventType.id,
      version: scenario.candidateVersion.version,
      schema: scenario.candidateVersion.schema,
      notes: scenario.candidateVersion.notes,
    });
    catalog = candidatePublish.catalog;

    const compatibility = candidatePublish.compatibility;
    const impact = computeConsumerImpact(catalog, scenario.eventType.id, scenario.candidateVersion.version);
    const affected = impact.filter((entry) => entry.result === 'incompatible');

    const findings: Finding[] = [...(compatibility?.findings ?? [])];
    for (const entry of affected) {
      const worst = entry.findings.find((f) => f.severity === 'critical') ?? entry.findings[0];
      findings.push({
        ruleId: 'CONSUMER_AFFECTED',
        severity: worst?.severity === 'critical' ? 'critical' : 'error',
        message: `El consumidor "${entry.consumer.name}" quedaría roto por la versión ${scenario.candidateVersion.version}.`,
        evidencePath: `/consumers/${entry.consumer.id}`,
        suggestion: 'Coordina el despliegue del consumidor antes de publicar esta versión, o revierte el cambio.',
      });
    }

    const truncated = findings.length > LIMITS.MAX_FINDINGS;
    const visibleFindings = truncated ? findings.slice(0, LIMITS.MAX_FINDINGS) : findings;

    const compatible = compatibility ? compatibility.result === 'compatible' : true;
    const summary = buildSummary({
      compatible,
      affectedCount: affected.length,
      totalConsumers: consumers.length,
      truncated,
      totalFindings: findings.length,
    });

    return {
      schemaVersion: '1.0.0',
      runId: createId('run'),
      status: truncated ? 'partial' : 'completed',
      summary,
      findings: visibleFindings,
      evidence: { rulesVersion: RULES_VERSION, scenarioId },
    };
  } catch (error) {
    if (error instanceof DomainError) {
      return failed(
        scenarioId,
        [
          {
            ruleId: error.code,
            severity: 'critical',
            message: error.message,
            evidencePath: error.path,
          },
        ],
        'La entrada no cumple las reglas del dominio.',
      );
    }
    const message = error instanceof Error ? error.message : 'Fallo no clasificado.';
    return failed(
      scenarioId,
      [
        {
          ruleId: 'INTERNAL_ERROR',
          severity: 'critical',
          message,
        },
      ],
      'No se pudo completar la ejecución.',
    );
  }
}

function buildSummary(params: {
  compatible: boolean;
  affectedCount: number;
  totalConsumers: number;
  truncated: boolean;
  totalFindings: number;
}): string {
  const { compatible, affectedCount, totalConsumers, truncated, totalFindings } = params;
  const parts: string[] = [];
  if (compatible && affectedCount === 0) {
    parts.push('La versión candidata es compatible hacia atrás; ningún consumidor se ve afectado.');
  } else {
    parts.push(
      `La versión candidata rompe compatibilidad backward: ${affectedCount} de ${totalConsumers} consumidor(es) afectado(s).`,
    );
  }
  if (truncated) {
    parts.push(`Se muestran ${LIMITS.MAX_FINDINGS} de ${totalFindings} hallazgos (resultado truncado).`);
  }
  return parts.join(' ');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
