import { useId, useState } from 'react';

type NameVersionEntry<K extends string> = { id?: string; name: string } & Record<K, string>;

interface Props<K extends string> {
  title: string;
  entries: NameVersionEntry<K>[];
  versionField: K;
  versionLabel: string;
  onChange: (entries: NameVersionEntry<K>[]) => void;
  testIdPrefix: string;
}

export function NameVersionListEditor<K extends string>({
  title,
  entries,
  versionField,
  versionLabel,
  onChange,
  testIdPrefix,
}: Props<K>) {
  const [name, setName] = useState('');
  const [version, setVersion] = useState('');
  const headingId = useId();

  function addEntry() {
    if (!name.trim() || !version.trim()) return;
    const entry = { name: name.trim() } as NameVersionEntry<K>;
    entry[versionField] = version.trim() as NameVersionEntry<K>[K];
    onChange([...entries, entry]);
    setName('');
    setVersion('');
  }

  function removeAt(index: number) {
    onChange(entries.filter((_, i) => i !== index));
  }

  function updateAt(index: number, patch: Partial<NameVersionEntry<K>>) {
    onChange(entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  }

  return (
    <fieldset>
      <legend id={headingId}>{title}</legend>
      {entries.length === 0 ? (
        <p className="empty-state">Sin entradas todavía.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {entries.map((entry, index) => (
            <li key={entry.id ?? `${entry.name}-${index}`} className="field-row">
              <label htmlFor={`${headingId}-${index}-name`} className="visually-hidden">
                Nombre
              </label>
              <input
                id={`${headingId}-${index}-name`}
                type="text"
                value={entry.name}
                onChange={(e) => updateAt(index, { name: e.target.value } as Partial<NameVersionEntry<K>>)}
              />
              <label htmlFor={`${headingId}-${index}-version`} className="visually-hidden">
                {versionLabel}
              </label>
              <input
                id={`${headingId}-${index}-version`}
                type="text"
                value={entry[versionField] ?? ''}
                onChange={(e) =>
                  updateAt(index, { [versionField]: e.target.value } as Partial<NameVersionEntry<K>>)
                }
                data-testid={`${testIdPrefix}-version-${index}`}
              />
              <button
                type="button"
                className="button danger small"
                onClick={() => removeAt(index)}
                aria-label={`Eliminar ${entry.name}`}
              >
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="field-row">
        <label htmlFor={`${headingId}-new-name`} className="visually-hidden">
          Nombre nuevo
        </label>
        <input
          id={`${headingId}-new-name`}
          type="text"
          placeholder="nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label htmlFor={`${headingId}-new-version`} className="visually-hidden">
          {versionLabel} nueva
        </label>
        <input
          id={`${headingId}-new-version`}
          type="text"
          placeholder={versionLabel}
          value={version}
          onChange={(e) => setVersion(e.target.value)}
        />
        <button type="button" className="button secondary small" onClick={addEntry} data-testid={`${testIdPrefix}-add`}>
          Añadir
        </button>
      </div>
    </fieldset>
  );
}
