import { useCallback, useEffect, useState } from 'react';
import { clearLocalCatalog, loadCatalogLocally, saveCatalogLocally } from '../../storage/db';
import type { Catalog } from '../../domain/types';

const CONSENT_KEY = 'esr-mini:persist-consent';

function readConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeConsent(value: boolean): void {
  try {
    localStorage.setItem(CONSENT_KEY, value ? 'true' : 'false');
  } catch {
    // Almacenamiento no disponible (modo privado, cuotas): la sesión sigue en memoria.
  }
}

export interface PersistenceState {
  consent: boolean;
  setConsent: (value: boolean) => void;
  restored: Catalog | undefined;
  restoring: boolean;
  persist: (catalog: Catalog) => void;
  deleteLocalData: () => Promise<void>;
}

/**
 * Gestiona el consentimiento explícito de persistencia local (opt-in) y el
 * guardado/lectura en IndexedDB. Por defecto la sesión vive solo en memoria
 * (ver 06-modelo-datos.md, sección "Persistencia").
 */
export function usePersistence(): PersistenceState {
  const [consent, setConsentState] = useState<boolean>(() => readConsent());
  const [restored, setRestored] = useState<Catalog | undefined>(undefined);
  const [restoring, setRestoring] = useState<boolean>(consent);

  useEffect(() => {
    if (!consent) {
      setRestoring(false);
      return;
    }
    let cancelled = false;
    setRestoring(true);
    loadCatalogLocally()
      .then((catalog) => {
        if (!cancelled) setRestored(catalog);
      })
      .catch(() => {
        if (!cancelled) setRestored(undefined);
      })
      .finally(() => {
        if (!cancelled) setRestoring(false);
      });
    return () => {
      cancelled = true;
    };
  }, [consent]);

  const setConsent = useCallback((value: boolean) => {
    writeConsent(value);
    setConsentState(value);
    if (!value) {
      void clearLocalCatalog();
    }
  }, []);

  const persist = useCallback(
    (catalog: Catalog) => {
      if (!consent) return;
      void saveCatalogLocally(catalog);
    },
    [consent],
  );

  const deleteLocalData = useCallback(async () => {
    await clearLocalCatalog();
    setRestored(undefined);
  }, []);

  return { consent, setConsent, restored, restoring, persist, deleteLocalData };
}
