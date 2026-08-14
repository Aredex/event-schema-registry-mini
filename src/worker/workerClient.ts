import type { RunOutput } from '../contracts/envelope';
import { createId } from '../domain/ids';
import type { WorkerRequest, WorkerResponse } from './engine.worker';

export function createEngineWorker(): Worker {
  return new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
}

interface PendingRun {
  resolve: (output: RunOutput) => void;
  onProgress?: (step: number, totalSteps: number) => void;
}

/**
 * Cliente ligero para el Web Worker del motor. Inyecta la fábrica del
 * worker para poder sustituirla por un doble de prueba en tests de
 * integración (jsdom no implementa Web Workers reales).
 */
export class EngineClient {
  private readonly worker: Worker;
  private readonly pending = new Map<string, PendingRun>();

  constructor(workerFactory: () => Worker = createEngineWorker) {
    this.worker = workerFactory();
    this.worker.addEventListener('message', this.handleMessage as EventListener);
  }

  run(input: unknown, onProgress?: (step: number, totalSteps: number) => void): {
    requestId: string;
    promise: Promise<RunOutput>;
  } {
    const requestId = createId('req');
    const promise = new Promise<RunOutput>((resolve) => {
      this.pending.set(requestId, { resolve, onProgress });
    });
    const message: WorkerRequest = { type: 'run', requestId, input };
    this.worker.postMessage(message);
    return { requestId, promise };
  }

  cancel(requestId: string): void {
    const message: WorkerRequest = { type: 'cancel', requestId };
    this.worker.postMessage(message);
  }

  dispose(): void {
    this.worker.removeEventListener('message', this.handleMessage as EventListener);
    this.worker.terminate();
    this.pending.clear();
  }

  private handleMessage = (event: MessageEvent<WorkerResponse>): void => {
    const message = event.data;
    const entry = this.pending.get(message.requestId);
    if (!entry) return;

    if (message.type === 'progress') {
      entry.onProgress?.(message.step, message.totalSteps);
      return;
    }

    if (message.type === 'result' || message.type === 'cancelled') {
      this.pending.delete(message.requestId);
      entry.resolve(message.output);
    }
  };
}
