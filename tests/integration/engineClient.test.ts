import { describe, expect, it } from 'vitest';
import { EngineClient } from '../../src/worker/workerClient';
import type { WorkerRequest, WorkerResponse } from '../../src/worker/engine.worker';
import { happyPathFixture } from '../../src/fixtures/happyPath';
import { runScenario } from '../../src/domain/runner';

/**
 * `jsdom` no implementa Web Workers reales, así que estas pruebas de
 * integración inyectan un doble de prueba que reproduce el protocolo de
 * mensajes de `src/worker/engine.worker.ts` (run/cancel/progress/result)
 * sin hilos reales. El recorrido con un Worker real se cubre en el E2E de
 * Playwright, que corre en un navegador de verdad.
 */
class FakeWorker {
  public posted: WorkerRequest[] = [];
  private listeners: Array<(event: MessageEvent<WorkerResponse>) => void> = [];

  addEventListener(_type: 'message', listener: (event: MessageEvent<WorkerResponse>) => void): void {
    this.listeners.push(listener);
  }

  removeEventListener(_type: 'message', listener: (event: MessageEvent<WorkerResponse>) => void): void {
    this.listeners = this.listeners.filter((l) => l !== listener);
  }

  terminate(): void {
    this.listeners = [];
  }

  postMessage(message: WorkerRequest): void {
    this.posted.push(message);
  }

  emit(response: WorkerResponse): void {
    const event = { data: response } as MessageEvent<WorkerResponse>;
    for (const listener of this.listeners) listener(event);
  }
}

describe('EngineClient (integration, fake worker)', () => {
  it('resolves run() with the result and forwards progress updates', async () => {
    const fake = new FakeWorker();
    const client = new EngineClient(() => fake as unknown as Worker);

    const progressUpdates: Array<[number, number]> = [];
    const { requestId, promise } = client.run(happyPathFixture, (step, total) => progressUpdates.push([step, total]));

    expect(fake.posted).toEqual([{ type: 'run', requestId, input: happyPathFixture }]);

    fake.emit({ type: 'progress', requestId, step: 1, totalSteps: 5 });
    fake.emit({ type: 'progress', requestId, step: 2, totalSteps: 5 });
    const output = runScenario(happyPathFixture);
    fake.emit({ type: 'result', requestId, output });

    await expect(promise).resolves.toEqual(output);
    expect(progressUpdates).toEqual([
      [1, 5],
      [2, 5],
    ]);
  });

  it('cancel() posts a cancel message and the pending run resolves as cancelled', async () => {
    const fake = new FakeWorker();
    const client = new EngineClient(() => fake as unknown as Worker);

    const { requestId, promise } = client.run(happyPathFixture);
    client.cancel(requestId);

    expect(fake.posted[1]).toEqual({ type: 'cancel', requestId });

    fake.emit({
      type: 'cancelled',
      requestId,
      output: {
        schemaVersion: '1.0.0',
        runId: 'run_test',
        status: 'cancelled',
        summary: 'La ejecución fue cancelada por el visitante.',
        findings: [{ ruleId: 'RUN_CANCELLED', severity: 'info', message: 'cancelado' }],
        evidence: { rulesVersion: '1.0.0', scenarioId: 'happy-path' },
      },
    });

    const output = await promise;
    expect(output.status).toBe('cancelled');
  });

  it('ignores messages for unknown/already-resolved request ids', async () => {
    const fake = new FakeWorker();
    const client = new EngineClient(() => fake as unknown as Worker);

    const output = runScenario(happyPathFixture);
    fake.emit({ type: 'result', requestId: 'unknown-request', output });

    // No debe lanzar ni afectar a ejecuciones futuras.
    const { requestId, promise } = client.run(happyPathFixture);
    fake.emit({ type: 'result', requestId, output });
    await expect(promise).resolves.toEqual(output);
  });
});
