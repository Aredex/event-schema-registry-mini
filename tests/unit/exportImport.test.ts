import { describe, expect, it } from 'vitest';
import {
  buildCatalogExport,
  CATALOG_EXPORT_FORMAT,
  exceedsExportLimit,
  parseCatalogImport,
  serializeCatalogExport,
} from '../../src/storage/exportImport';
import { emptyCatalog } from '../../src/domain/types';
import { LIMITS } from '../../src/domain/limits';

function sampleCatalog() {
  return {
    ...emptyCatalog(),
    eventTypes: [{ id: 'e1', name: 'order.created', description: 'sensitive notes here', createdAt: 'now' }],
    schemaVersions: [
      {
        id: 'v1',
        eventTypeId: 'e1',
        version: '1.0.0',
        schema: { type: 'object' as const, additionalProperties: false, required: [], properties: {} },
        notes: 'internal note that should be redactable',
        createdAt: 'now',
      },
    ],
  };
}

describe('buildCatalogExport redaction', () => {
  it('keeps free text when includeFreeText is true', () => {
    const exportData = buildCatalogExport(sampleCatalog(), { includeFreeText: true });
    expect(exportData.catalog.eventTypes[0].description).toContain('sensitive');
    expect(exportData.catalog.schemaVersions[0].notes).toContain('internal note');
  });

  it('redacts free text when includeFreeText is false', () => {
    const exportData = buildCatalogExport(sampleCatalog(), { includeFreeText: false });
    expect(exportData.catalog.eventTypes[0].description).toBe('');
    expect(exportData.catalog.schemaVersions[0].notes).toBe('');
  });

  it('stamps the export format and version', () => {
    const exportData = buildCatalogExport(sampleCatalog(), { includeFreeText: true });
    expect(exportData.format).toBe(CATALOG_EXPORT_FORMAT);
  });
});

describe('serializeCatalogExport / exceedsExportLimit', () => {
  it('measures byte size and respects the 5 MB limit', () => {
    const exportData = buildCatalogExport(sampleCatalog(), { includeFreeText: true });
    const { bytes } = serializeCatalogExport(exportData);
    expect(bytes).toBeGreaterThan(0);
    expect(exceedsExportLimit(bytes)).toBe(false);
    expect(exceedsExportLimit(LIMITS.MAX_EXPORT_BYTES + 1)).toBe(true);
  });
});

describe('parseCatalogImport', () => {
  it('accepts a round-tripped export', () => {
    const exportData = buildCatalogExport(sampleCatalog(), { includeFreeText: true });
    const { json } = serializeCatalogExport(exportData);
    const result = parseCatalogImport(JSON.parse(json));
    expect(result.valid).toBe(true);
    expect(result.catalog?.eventTypes).toHaveLength(1);
  });

  it('rejects a file with the wrong format marker', () => {
    const result = parseCatalogImport({ format: 'something-else', catalog: emptyCatalog() });
    expect(result.valid).toBe(false);
  });

  it('rejects a file with a malformed catalog', () => {
    const result = parseCatalogImport({ format: CATALOG_EXPORT_FORMAT, formatVersion: '1.0.0', catalog: { eventTypes: 'nope' } });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects a non-object payload', () => {
    expect(parseCatalogImport('nonsense').valid).toBe(false);
  });
});
