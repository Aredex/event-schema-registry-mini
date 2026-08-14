import type { RunOutput } from '../../contracts/envelope';

const STATUS_LABEL: Record<RunOutput['status'] | 'idle' | 'processing', string> = {
  idle: 'preparada',
  processing: 'procesando',
  completed: 'completada',
  partial: 'parcial',
  failed: 'con errores',
  cancelled: 'cancelada',
};

interface Props {
  status: 'idle' | 'processing' | RunOutput['status'];
  output: RunOutput | null;
  progress: { step: number; totalSteps: number } | null;
  onCancel: () => void;
  onExportRun: () => void;
}

export function ResultPanel({ status, output, progress, onCancel, onExportRun }: Props) {
  return (
    <section aria-labelledby="result-heading">
      <div className="field-row" style={{ justifyContent: 'space-between' }}>
        <h2 id="result-heading">Resultado</h2>
        <span className="status-badge" data-status={status} data-testid="run-status">
          {STATUS_LABEL[status]}
        </span>
      </div>

      <div role="status" aria-live="polite" className="visually-hidden">
        Ejecución {STATUS_LABEL[status]}
        {output ? `. ${output.summary}` : ''}
      </div>

      {status === 'processing' && (
        <div>
          <p>
            Procesando{progress ? ` (paso ${progress.step} de ${progress.totalSteps})` : '…'}
          </p>
          <button type="button" className="button secondary" onClick={onCancel} data-testid="cancel-run">
            Cancelar
          </button>
        </div>
      )}

      {status === 'idle' && !output && (
        <p className="empty-state">Aún no hay resultado. Ejecuta el fixture para ver cada decisión.</p>
      )}

      {output && status !== 'processing' && (
        <div data-testid="result-content">
          <p>{output.summary}</p>
          <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--color-ink-soft)' }}>
            runId: {output.runId} · scenarioId: {output.evidence.scenarioId} · rulesVersion:{' '}
            {output.evidence.rulesVersion}
          </p>

          {output.findings.length === 0 ? (
            <p>Sin hallazgos que revisar.</p>
          ) : (
            <ul className="finding-list" data-testid="findings-list">
              {output.findings.map((finding, index) => (
                <li key={`${finding.ruleId}-${index}`} className="finding" data-severity={finding.severity}>
                  <p className="rule-id">
                    {finding.ruleId} · {finding.severity}
                  </p>
                  <p>{finding.message}</p>
                  {finding.evidencePath && <p className="mono">evidencia: {finding.evidencePath}</p>}
                  {finding.suggestion && <p className="suggestion">Sugerencia: {finding.suggestion}</p>}
                </li>
              ))}
            </ul>
          )}

          <div className="export-actions">
            <button type="button" className="button secondary" onClick={onExportRun} data-testid="export-run">
              Exportar evidencia de esta ejecución
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
