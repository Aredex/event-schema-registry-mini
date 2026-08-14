/// <reference lib="webworker" />
import type { RunOutput } from '../contracts/envelope';
import { createId } from '../domain/ids';
import { RULES_VERSION, runScenario } from '../domain/runner';

/**
 * Web Worker que ejecuta el motor de dominio fuera del hilo principal
 * (ver 05-arquitectura-tecnica.md). El cálculo real es rápido; se reparte en
 * pasos cortos para poder mostrar "procesando" y honrar la cancelación del
 * visitante sin bloquear la UI.
 */

export type WorkerRequest =
  | { type: 'run'; requestId: string; input: unknown }
  | { type: 'cancel'; requestId: string };

export type WorkerResponse =
  | { type: 'progress'; requestId: string; step: number; totalSteps: number }
  | { type: 'result'; requestId: string; output: RunOutput }
  | { type: 'cancelled'; requestId: string; output: RunOutput };

const cancelled = new Set<string>();
const STEPS = 5;
const STEP_DELAY_MS = 90;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cancelledOutput(scenarioId: string): RunOutput {
  return {
    schemaVersion: '1.0.0',
    runId: createId('run'),
    status: 'cancelled',
    summary: 'La ejecución fue cancelada por el visitante.',
    findings: [
      {
        ruleId: 'RUN_CANCELLED',
        severity: 'info',
        message: 'El visitante canceló la ejecución antes de completarse.',
        suggestion: 'Vuelve a ejecutar el escenario cuando quieras.',
      },
    ],
    evidence: { rulesVersion: RULES_VERSION, scenarioId },
  };
}

function readScenarioId(input: unknown): string {
  if (typeof input === 'object' && input !== null && 'scenarioId' in input) {
    const value = (input as { scenarioId: unknown }).scenarioId;
    if (typeof value === 'string') return value;
  }
  return 'unknown';
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;

  if (message.type === 'cancel') {
    cancelled.add(message.requestId);
    return;
  }

  if (message.type === 'run') {
    void handleRun(message.requestId, message.input);
  }
});

async function handleRun(requestId: string, input: unknown): Promise<void> {
  const scenarioId = readScenarioId(input);

  for (let step = 1; step <= STEPS; step += 1) {
    if (cancelled.has(requestId)) {
      cancelled.delete(requestId);
      const response: WorkerResponse = {
        type: 'cancelled',
        requestId,
        output: cancelledOutput(scenarioId),
      };
      postMessage(response);
      return;
    }
    postMessage({ type: 'progress', requestId, step, totalSteps: STEPS } satisfies WorkerResponse);
    await delay(STEP_DELAY_MS);
  }

  if (cancelled.has(requestId)) {
    cancelled.delete(requestId);
    postMessage({
      type: 'cancelled',
      requestId,
      output: cancelledOutput(scenarioId),
    } satisfies WorkerResponse);
    return;
  }

  const output = runScenario(input);
  postMessage({ type: 'result', requestId, output } satisfies WorkerResponse);
}
