import type { AffectedConsumer, Catalog } from '../../domain/types';

interface Props {
  catalog: Catalog;
  lastImpact: AffectedConsumer[];
  lastEventTypeId: string | null;
  lastCandidateVersion: string | null;
}

export function RegistryView({ catalog, lastImpact, lastEventTypeId, lastCandidateVersion }: Props) {
  const eventType = catalog.eventTypes.find((e) => e.id === lastEventTypeId);

  return (
    <section aria-labelledby="registry-heading" className="panel">
      <h2 id="registry-heading">Grafo de impacto</h2>
      {lastEventTypeId && lastCandidateVersion ? (
        <>
          <p>
            Consumidores declarados para <strong>{eventType?.name ?? lastEventTypeId}</strong> frente a la versión
            candidata <code>{lastCandidateVersion}</code>:
          </p>
          {lastImpact.length === 0 ? (
            <p className="empty-state">Este tipo de evento aún no tiene consumidores declarados.</p>
          ) : (
            <ul className="consumer-graph" data-testid="impact-graph">
              {lastImpact.map((entry) => {
                const affected = entry.result === 'incompatible';
                return (
                  <li
                    key={entry.consumer.id}
                    className="consumer-node"
                    data-affected={affected}
                    data-testid={`impact-consumer-${entry.consumer.name}`}
                  >
                    <span>
                      <strong>{entry.consumer.name}</strong>{' '}
                      <span className="mono">(construido contra {entry.consumer.compatibleWith})</span>
                    </span>
                    <span>{affected ? 'Afectado' : 'OK'}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p className="empty-state">Ejecuta un escenario para calcular el grafo de impacto.</p>
      )}

      <h3>Catálogo acumulado en esta sesión</h3>
      {catalog.eventTypes.length === 0 ? (
        <p className="empty-state">Todavía no se publicó ningún tipo de evento.</p>
      ) : (
        <div className="overflow-x">
          <table className="registry-table">
            <caption>Tipos de evento, versiones publicadas, productores y consumidores.</caption>
            <thead>
              <tr>
                <th scope="col">Tipo de evento</th>
                <th scope="col">Versiones</th>
                <th scope="col">Productores</th>
                <th scope="col">Consumidores</th>
              </tr>
            </thead>
            <tbody>
              {catalog.eventTypes.map((et) => {
                const versions = catalog.schemaVersions.filter((v) => v.eventTypeId === et.id);
                const producers = catalog.producers.filter((p) => p.eventTypeId === et.id);
                const consumers = catalog.consumers.filter((c) => c.eventTypeId === et.id);
                return (
                  <tr key={et.id}>
                    <th scope="row">{et.name}</th>
                    <td>{versions.map((v) => v.version).join(', ') || '—'}</td>
                    <td>{producers.map((p) => `${p.name} (${p.producesVersion})`).join(', ') || '—'}</td>
                    <td>{consumers.map((c) => `${c.name} (${c.compatibleWith})`).join(', ') || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
