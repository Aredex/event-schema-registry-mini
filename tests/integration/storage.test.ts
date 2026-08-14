import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { clearLocalCatalog, loadCatalogLocally, saveCatalogLocally } from '../../src/storage/db';
import { emptyCatalog } from '../../src/domain/types';

describe('IndexedDB persistence (integration, fake-indexeddb)', () => {
  afterEach(async () => {
    await clearLocalCatalog();
  });

  it('returns undefined when nothing was ever saved', async () => {
    expect(await loadCatalogLocally()).toBeUndefined();
  });

  it('round-trips a catalog through save/load', async () => {
    const catalog = {
      ...emptyCatalog(),
      eventTypes: [{ id: 'e1', name: 'order.created', description: '', createdAt: 'now' }],
    };
    await saveCatalogLocally(catalog);
    const loaded = await loadCatalogLocally();
    expect(loaded?.eventTypes).toHaveLength(1);
    expect(loaded?.eventTypes[0].id).toBe('e1');
  });

  it('clears the persisted catalog (botón "Eliminar datos locales")', async () => {
    await saveCatalogLocally({ ...emptyCatalog(), eventTypes: [{ id: 'e1', name: 'x', description: '', createdAt: 'now' }] });
    await clearLocalCatalog();
    expect(await loadCatalogLocally()).toBeUndefined();
  });
});
