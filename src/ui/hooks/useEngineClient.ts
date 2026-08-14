import { useEffect, useRef } from 'react';
import { EngineClient } from '../../worker/workerClient';

/** Crea un único EngineClient (y su Web Worker) por ciclo de vida del componente. */
export function useEngineClient(): EngineClient {
  const ref = useRef<EngineClient | null>(null);
  if (!ref.current) {
    ref.current = new EngineClient();
  }

  useEffect(() => {
    const client = ref.current;
    return () => {
      client?.dispose();
    };
  }, []);

  return ref.current;
}
