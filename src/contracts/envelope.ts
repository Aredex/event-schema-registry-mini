/**
 * Tipos TypeScript que reflejan contracts/input.schema.json y
 * contracts/output.schema.json (fuente de verdad). Cualquier cambio aquí
 * debe reflejarse también en los .schema.json y verificarse con
 * tests/contract/*.test.ts.
 */

export const CONTRACT_SCHEMA_VERSION = '1.0.0' as const;

export interface ScenarioOptions {
  deterministic: boolean;
}

export interface RunInput {
  schemaVersion: '1.0.0';
  scenarioId: string;
  payload: Record<string, unknown>;
  options: ScenarioOptions;
}

export type FindingSeverity = 'info' | 'warning' | 'error' | 'critical';

export interface Finding {
  ruleId: string;
  severity: FindingSeverity;
  message: string;
  evidencePath?: string;
  suggestion?: string;
}

export type RunStatus = 'completed' | 'partial' | 'failed' | 'cancelled';

export interface RunEvidence {
  rulesVersion: string;
  scenarioId: string;
}

export interface RunOutput {
  schemaVersion: '1.0.0';
  runId: string;
  status: RunStatus;
  summary: string;
  findings: Finding[];
  evidence: RunEvidence;
}

export type ErrorCode =
  | 'INPUT_INVALID'
  | 'LIMIT_EXCEEDED'
  | 'RUN_CANCELLED'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'INTERNAL_ERROR';
