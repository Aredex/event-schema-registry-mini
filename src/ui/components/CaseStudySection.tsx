const REPO_URL = 'https://github.com/Aredex/event-schema-registry-mini';

export function CaseStudySection() {
  return (
    <section aria-labelledby="case-study-heading" className="panel">
      <h2 id="case-study-heading">Caso de estudio</h2>
      <p>
        <strong>Problema:</strong> un cambio en un evento puede romper consumidores sin que el productor lo sepa.
      </p>
      <p>
        <strong>Restricción:</strong> demostrarlo sin VPS, sin datos privados y sin dependencia permanente de un
        tercero.
      </p>
      <p>
        <strong>Decisión:</strong> aplicación 100% estática — TypeScript en el navegador, procesamiento en un Web
        Worker, persistencia local opcional. Ningún dato sale del dispositivo salvo que el visitante exporte un
        archivo explícitamente.
      </p>
      <p>
        <strong>Prueba:</strong> cinco fixtures (caso feliz, entrada inválida, límite exacto, entrada hostil,
        adaptador caído), reglas de compatibilidad con pruebas unitarias y de contrato, y un recorrido E2E con
        Playwright que sustituye a las "5 pruebas observadas" con usuarios reales que no fue posible convocar en
        este ciclo.
      </p>
      <p>
        Repositorio con historial completo, tests y decisiones documentadas:{' '}
        <a href={REPO_URL} rel="noopener noreferrer">
          {REPO_URL}
        </a>
        .
      </p>
    </section>
  );
}
