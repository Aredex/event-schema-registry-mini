interface Props {
  consent: boolean;
  onConsentChange: (value: boolean) => void;
  onDeleteLocalData: () => void;
  deleting: boolean;
}

export function PrivacyPanel({ consent, onConsentChange, onDeleteLocalData, deleting }: Props) {
  return (
    <section aria-labelledby="privacy-heading" className="panel">
      <h2 id="privacy-heading">Privacidad</h2>
      <p>
        Todo corre en tu navegador. Por defecto el catálogo vive solo en memoria y desaparece al recargar la
        página. Nada se envía a ningún servidor.
      </p>
      <label htmlFor="persist-consent" className="field-row">
        <input
          id="persist-consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => onConsentChange(e.target.checked)}
          data-testid="persist-consent"
        />
        Guardar el catálogo en este dispositivo (IndexedDB) entre visitas
      </label>
      <button
        type="button"
        className="button danger small"
        onClick={onDeleteLocalData}
        disabled={deleting}
        data-testid="delete-local-data"
      >
        Eliminar datos locales
      </button>
      <p style={{ fontSize: '0.85rem', color: 'var(--color-ink-soft)', marginTop: 'var(--space-2)' }}>
        Esta herramienta no certifica seguridad ni anonimización de tus datos reales; úsala con los fixtures
        incluidos o con datos sintéticos.
      </p>
    </section>
  );
}
