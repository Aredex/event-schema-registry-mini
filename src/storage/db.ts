import type { Catalog } from '../domain/types';

const DB_NAME = 'event-schema-registry-mini';
const DB_VERSION = 1;
const STORE_NAME = 'catalog';
const RECORD_KEY = 'current';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
  });
}

/** Persiste el catálogo completo en IndexedDB (requiere consentimiento explícito del visitante). */
export async function saveCatalogLocally(catalog: Catalog): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(catalog, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('No se pudo guardar en IndexedDB.'));
  });
  db.close();
}

/** Recupera el catálogo persistido, o `undefined` si nunca se guardó nada. */
export async function loadCatalogLocally(): Promise<Catalog | undefined> {
  const db = await openDb();
  const result = await new Promise<Catalog | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
    request.onsuccess = () => resolve((request.result as Catalog | undefined) ?? undefined);
    request.onerror = () => reject(request.error ?? new Error('No se pudo leer IndexedDB.'));
  });
  db.close();
  return result;
}

/** Botón "Eliminar datos locales": borra el catálogo persistido en este dispositivo. */
export async function clearLocalCatalog(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('No se pudo borrar IndexedDB.'));
  });
  db.close();
}
