import { LIMITS } from '../domain/limits';
import type { Catalog } from '../domain/types';
import { emptyCatalog } from '../domain/types';

export const CATALOG_EXPORT_FORMAT = 'event-schema-registry-mini/catalog-export';
export const CATALOG_EXPORT_VERSION = '1.0.0';

export interface CatalogExport {
  format: typeof CATALOG_EXPORT_FORMAT;
  formatVersion: typeof CATALOG_EXPORT_VERSION;
  exportedAt: string;
  catalog: Catalog;
}

export interface ExportOptions {
  /**
   * Redacción configurable (ver 08-seguridad-privacidad.md): si es `false`,
   * las notas libres de cada versión y la descripción del tipo de evento se
   * excluyen del export porque son el único texto libre donde alguien podría
   * pegar algo sensible por error.
   */
  includeFreeText: boolean;
}

/** Construye el objeto de export, aplicando la redacción configurada. */
export function buildCatalogExport(catalog: Catalog, options: ExportOptions): CatalogExport {
  const redacted: Catalog = options.includeFreeText
    ? catalog
    : {
        ...catalog,
        eventTypes: catalog.eventTypes.map((e) => ({ ...e, description: '' })),
        schemaVersions: catalog.schemaVersions.map((v) => ({ ...v, notes: '' })),
      };

  return {
    format: CATALOG_EXPORT_FORMAT,
    formatVersion: CATALOG_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    catalog: redacted,
  };
}

export interface SerializedExport {
  json: string;
  bytes: number;
}

/** Serializa el export a JSON y calcula su tamaño para aplicar el límite de 5 MB. */
export function serializeCatalogExport(exportData: CatalogExport): SerializedExport {
  const json = JSON.stringify(exportData, null, 2);
  const bytes = new TextEncoder().encode(json).length;
  return { json, bytes };
}

export function exceedsExportLimit(bytes: number): boolean {
  return bytes > LIMITS.MAX_EXPORT_BYTES;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ImportResult {
  valid: boolean;
  errors: string[];
  catalog?: Catalog;
}

/** Valida un archivo de import antes de sobrescribir el catálogo local. */
export function parseCatalogImport(raw: unknown): ImportResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { valid: false, errors: ['El archivo no contiene un objeto JSON válido.'] };
  }
  if (raw.format !== CATALOG_EXPORT_FORMAT) {
    errors.push('El archivo no es un export reconocido de Event Schema Registry Mini.');
  }
  if (typeof raw.formatVersion !== 'string') {
    errors.push('Falta formatVersion en el archivo.');
  }
  const catalog = raw.catalog;
  if (!isPlainObject(catalog)) {
    errors.push('Falta el catálogo dentro del archivo.');
  } else {
    for (const key of ['eventTypes', 'schemaVersions', 'producers', 'consumers', 'checks']) {
      if (!Array.isArray((catalog as Record<string, unknown>)[key])) {
        errors.push(`catalog.${key} debe ser un array.`);
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: [], catalog: { ...emptyCatalog(), ...(catalog as Partial<Catalog>) } };
}

/**
 * Dispara la descarga del export como archivo adjunto. En una app 100%
 * estática no hay respuesta HTTP donde fijar `Content-Disposition`; el
 * atributo `download` del enlace es el equivalente del lado del navegador
 * (fuerza "guardar como" en vez de navegar) y es lo que documentamos como
 * tal en el caso de estudio.
 */
export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
