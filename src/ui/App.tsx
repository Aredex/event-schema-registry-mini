import { useCallback, useEffect, useRef, useState } from 'react';
import type { RunInput, RunOutput } from '../contracts/envelope';
import { applyScenarioToCatalog } from '../domain/apply';
import { validateScenarioPayload } from '../domain/scenarioPayload';
import type { AffectedConsumer, Catalog } from '../domain/types';
import { emptyCatalog } from '../domain/types';
import { getScenario, happyPathFixture } from '../fixtures';
import { serializeCatalogExport, triggerDownload, buildCatalogExport } from '../storage/exportImport';
import { CaseStudySection } from './components/CaseStudySection';
import { CatalogBackup } from './components/CatalogBackup';
import { HowItWorks } from './components/HowItWorks';
import { NameVersionListEditor } from './components/NameVersionListEditor';
import { PrivacyPanel } from './components/PrivacyPanel';
import { RegistryView } from './components/RegistryView';
import { ResultPanel } from './components/ResultPanel';
import { SchemaFieldsEditor } from './components/SchemaFieldsEditor';
import { ScenarioSelector } from './components/ScenarioSelector';
import { draftFromFixtureInput, draftToRunInput, type DraftScenario } from './draft';
import { useEngineClient } from './hooks/useEngineClient';
import { usePersistence } from './hooks/usePersistence';

type RunStatus = 'idle' | 'processing' | RunOutput['status'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function App() {
  const engine = useEngineClient();
  const persistence = usePersistence();

  const [draft, setDraft] = useState<DraftScenario>(() => draftFromFixtureInput(happyPathFixture));
  const [runStatus, setRunStatus] = useState<RunStatus>('idle');
  const [runOutput, setRunOutput] = useState<RunOutput | null>(null);
  const [progress, setProgress] = useState<{ step: number; totalSteps: number } | null>(null);
  const [currentRequestId, setCurrentRequestId] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<Catalog>(() => persistence.restored ?? emptyCatalog());
  const [lastImpact, setLastImpact] = useState<AffectedConsumer[]>([]);
  const [lastEventTypeId, setLastEventTypeId] = useState<string | null>(null);
  const [lastCandidateVersion, setLastCandidateVersion] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (persistence.restored) {
      setCatalog(persistence.restored);
    }
  }, [persistence.restored]);

  const executeRun = useCallback(
    async (input: RunInput) => {
      setRunStatus('processing');
      setProgress(null);
      setRunOutput(null);
      const { requestId, promise } = engine.run(input, (step, totalSteps) => setProgress({ step, totalSteps }));
      setCurrentRequestId(requestId);
      const output = await promise;
      setCurrentRequestId(null);
      setRunOutput(output);
      setRunStatus(output.status);

      if (output.status === 'completed' || output.status === 'partial') {
        const shapeCheck = validateScenarioPayload(input.payload);
        if (shapeCheck.parsed) {
          const { catalog: nextCatalog, impact } = applyScenarioToCatalog(catalog, shapeCheck.parsed);
          setCatalog(nextCatalog);
          setLastImpact(impact);
          setLastEventTypeId(shapeCheck.parsed.eventType.id);
          setLastCandidateVersion(shapeCheck.parsed.candidateVersion.version);
          persistence.persist(nextCatalog);
        }
      }
    },
    [catalog, engine, persistence],
  );

  function handleSelectScenario(scenarioId: string) {
    const scenario = getScenario(scenarioId);
    if (!scenario) return;
    setDraft(draftFromFixtureInput(scenario.input));
    setRunOutput(null);
    setRunStatus('idle');
  }

  function handleHeroCta() {
    setDraft(draftFromFixtureInput(happyPathFixture));
    void executeRun(happyPathFixture);
    resultRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function handleRunClick() {
    void executeRun(draftToRunInput(draft));
  }

  function handleCancel() {
    if (currentRequestId) {
      engine.cancel(currentRequestId);
    }
  }

  function handleExportRun() {
    if (!runOutput) return;
    triggerDownload(
      `event-schema-registry-mini-run-${runOutput.runId}.json`,
      JSON.stringify(runOutput, null, 2),
      'application/json',
    );
  }

  async function handleDeleteLocalData() {
    setDeleting(true);
    await persistence.deleteLocalData();
    setCatalog(emptyCatalog());
    setLastImpact([]);
    setLastEventTypeId(null);
    setLastCandidateVersion(null);
    setDeleting(false);
  }

  function handleImportCatalog(imported: Catalog) {
    setCatalog(imported);
    persistence.persist(imported);
  }

  // Export directo del catálogo completo, usado por el CTA del hero si el visitante quiere el backup rápido.
  function quickExportCatalog() {
    const exportData = buildCatalogExport(catalog, { includeFreeText: true });
    const { json } = serializeCatalogExport(exportData);
    triggerDownload(`event-schema-registry-mini-backup-${Date.now()}.json`, json, 'application/json');
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <div className="app-shell">
        <header className="app-header">
          <span className="brand">Event Schema Registry Mini</span>
          <a href="#privacy" className="button secondary small">
            Privacidad
          </a>
        </header>

        <main id="main-content">
          <section className="hero" aria-labelledby="hero-heading">
            <h1 id="hero-heading">Haz visible lo que normalmente falla en silencio.</h1>
            <p className="lede">
              Versiona un schema de evento, valida su compatibilidad backward y descubre en segundos qué
              consumidores rompería un cambio, antes de publicarlo.
            </p>
            <div className="privacy-note">
              Usa el ejemplo incluido o edítalo. El modo local no envía tus datos a ningún servidor.
            </div>
            <p>
              <button type="button" className="button" onClick={handleHeroCta} data-testid="hero-run-cta">
                Ejecutar escenario
              </button>{' '}
              <button type="button" className="button secondary" onClick={quickExportCatalog}>
                Exportar catálogo
              </button>
            </p>
          </section>

          <section aria-labelledby="workbench-heading">
            <h2 id="workbench-heading" className="visually-hidden">
              Banco de trabajo
            </h2>
            <div className="workbench">
              <div>
                <div className="panel">
                  <ScenarioSelector activeScenarioId={draft.scenarioId} onSelect={handleSelectScenario} />
                </div>

                <div className="panel">
                  <h2>Tipo de evento y versión base</h2>
                  <div className="field-row">
                    <label htmlFor="event-type-name">Nombre del evento</label>
                    <input
                      id="event-type-name"
                      type="text"
                      value={draft.eventType.name}
                      onChange={(e) => setDraft({ ...draft, eventType: { ...draft.eventType, name: e.target.value } })}
                    />
                  </div>
                  <div className="field-row">
                    <label htmlFor="base-version">Versión base</label>
                    <input
                      id="base-version"
                      type="text"
                      value={draft.baseVersion.version}
                      readOnly
                      aria-readonly="true"
                    />
                  </div>
                  <SchemaFieldsEditor title="Campos de la versión base (referencia)" schema={draft.baseVersion.schema} onChange={() => {}} readOnly />
                </div>

                <div className="panel">
                  <h2>Versión candidata</h2>
                  <div className="field-row">
                    <label htmlFor="candidate-version">Versión candidata</label>
                    <input
                      id="candidate-version"
                      type="text"
                      value={draft.candidateVersion.version}
                      data-testid="candidate-version-input"
                      onChange={(e) =>
                        setDraft({ ...draft, candidateVersion: { ...draft.candidateVersion, version: e.target.value } })
                      }
                    />
                  </div>
                  <SchemaFieldsEditor
                    title="Campos de la versión candidata (editable)"
                    schema={draft.candidateVersion.schema}
                    onChange={(schema) => setDraft({ ...draft, candidateVersion: { ...draft.candidateVersion, schema } })}
                  />
                </div>

                <div className="panel">
                  <NameVersionListEditor
                    title="Productores"
                    entries={draft.producers}
                    versionField="producesVersion"
                    versionLabel="Versión que produce"
                    onChange={(entries) => setDraft({ ...draft, producers: entries as DraftScenario['producers'] })}
                    testIdPrefix="producer"
                  />
                  <NameVersionListEditor
                    title="Consumidores"
                    entries={draft.consumers}
                    versionField="compatibleWith"
                    versionLabel="Versión con la que fue construido"
                    onChange={(entries) => setDraft({ ...draft, consumers: entries as DraftScenario['consumers'] })}
                    testIdPrefix="consumer"
                  />
                </div>

                <div className="panel">
                  <label htmlFor="deterministic-toggle" className="field-row">
                    <input
                      id="deterministic-toggle"
                      type="checkbox"
                      checked={draft.deterministic}
                      onChange={(e) => setDraft({ ...draft, deterministic: e.target.checked })}
                      data-testid="deterministic-toggle"
                    />
                    Modo determinista (sin este modo, el adaptador real está desactivado por kill switch)
                  </label>
                  <div className="field-row">
                    <button
                      type="button"
                      className="button"
                      onClick={handleRunClick}
                      disabled={runStatus === 'processing'}
                      data-testid="run-scenario"
                    >
                      Ejecutar escenario
                    </button>
                  </div>
                </div>
              </div>

              <div ref={resultRef}>
                <div className="panel">
                  <ResultPanel
                    status={runStatus}
                    output={runOutput}
                    progress={progress}
                    onCancel={handleCancel}
                    onExportRun={handleExportRun}
                  />
                </div>

                <RegistryView
                  catalog={catalog}
                  lastImpact={lastImpact}
                  lastEventTypeId={lastEventTypeId}
                  lastCandidateVersion={lastCandidateVersion}
                />
              </div>
            </div>
          </section>

          <HowItWorks />

          <div id="privacy">
            <PrivacyPanel
              consent={persistence.consent}
              onConsentChange={persistence.setConsent}
              onDeleteLocalData={() => void handleDeleteLocalData()}
              deleting={deleting}
            />
          </div>

          <CatalogBackup catalog={catalog} onImport={handleImportCatalog} />

          <CaseStudySection />
        </main>

        <footer className="app-footer">
          <p>
            Event Schema Registry Mini · demo estática, sin cuentas ni backend propio. Repositorio y decisiones en
            el caso de estudio de arriba.
          </p>
        </footer>
      </div>
    </>
  );
}
