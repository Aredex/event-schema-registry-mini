import { useId, useRef, useState } from 'react';
import {
  buildCatalogExport,
  exceedsExportLimit,
  parseCatalogImport,
  serializeCatalogExport,
  triggerDownload,
} from '../../storage/exportImport';
import type { Catalog } from '../../domain/types';

interface Props {
  catalog: Catalog;
  onImport: (catalog: Catalog) => void;
}

export function CatalogBackup({ catalog, onImport }: Props) {
  const [includeFreeText, setIncludeFreeText] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [messageKind, setMessageKind] = useState<'success' | 'error'>('success');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const headingId = useId();

  function handleExport() {
    const exportData = buildCatalogExport(catalog, { includeFreeText });
    const { json, bytes } = serializeCatalogExport(exportData);
    if (exceedsExportLimit(bytes)) {
      setMessageKind('error');
      setMessage(`El export supera el límite de 5 MB (${(bytes / (1024 * 1024)).toFixed(1)} MB). Reduce el catálogo.`);
      return;
    }
    triggerDownload(`event-schema-registry-mini-backup-${Date.now()}.json`, json, 'application/json');
    setMessageKind('success');
    setMessage(`Backup exportado (${(bytes / 1024).toFixed(1)} KB).`);
  }

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const result = parseCatalogImport(parsed);
        if (!result.valid || !result.catalog) {
          setMessageKind('error');
          setMessage(`Archivo inválido: ${result.errors.join(' ')}`);
          return;
        }
        onImport(result.catalog);
        setMessageKind('success');
        setMessage('Catálogo importado correctamente.');
      } catch {
        setMessageKind('error');
        setMessage('El archivo no es JSON válido.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <section aria-labelledby={headingId} className="panel">
      <h2 id={headingId}>Backup del catálogo</h2>
      <p>
        Exporta o importa el catálogo completo (tipos de evento, versiones, productores, consumidores y
        verificaciones) como copia de seguridad. Ver riesgo vigilado: pérdida de datos locales.
      </p>
      <label htmlFor="include-free-text" className="field-row">
        <input
          id="include-free-text"
          type="checkbox"
          checked={includeFreeText}
          onChange={(e) => setIncludeFreeText(e.target.checked)}
        />
        Incluir notas y descripciones libres (desactívalo para redactarlas)
      </label>
      <div className="export-actions">
        <button type="button" className="button" onClick={handleExport} data-testid="export-catalog">
          Exportar catálogo completo
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => fileInputRef.current?.click()}
          data-testid="import-catalog-trigger"
        >
          Importar catálogo
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          aria-label="Archivo de backup del catálogo a importar"
          className="visually-hidden"
          data-testid="import-catalog-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
      </div>
      {message && (
        <p role="status" data-testid="backup-message" style={{ color: messageKind === 'error' ? 'var(--color-critical)' : 'var(--color-success)' }}>
          {message}
        </p>
      )}
    </section>
  );
}
