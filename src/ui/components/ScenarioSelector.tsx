import { SCENARIOS } from '../../fixtures';

interface Props {
  activeScenarioId: string;
  onSelect: (scenarioId: string) => void;
}

export function ScenarioSelector({ activeScenarioId, onSelect }: Props) {
  return (
    <div>
      <h2 id="scenario-heading">Escenario</h2>
      <p>Elige un fixture de partida. Puedes editarlo antes de ejecutar.</p>
      <ul className="scenario-list" aria-labelledby="scenario-heading">
        {SCENARIOS.map((scenario) => {
          const active = scenario.id === activeScenarioId;
          return (
            <li key={scenario.id} className="scenario-option" data-active={active}>
              <button
                type="button"
                onClick={() => onSelect(scenario.id)}
                aria-pressed={active}
                data-testid={`scenario-${scenario.id}`}
              >
                <strong>{scenario.label}</strong>
                <small>{scenario.description}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
