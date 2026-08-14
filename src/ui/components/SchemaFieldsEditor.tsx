import { useId, useState } from 'react';
import type { EventJsonSchema, FieldType } from '../../domain/types';
import {
  FIELD_TYPES,
  addFieldToSchema,
  removeFieldFromSchema,
  toggleFieldRequired,
  updateFieldEnum,
  updateFieldType,
} from '../draft';

interface Props {
  title: string;
  schema: EventJsonSchema;
  onChange: (schema: EventJsonSchema) => void;
  readOnly?: boolean;
}

export function SchemaFieldsEditor({ title, schema, onChange, readOnly = false }: Props) {
  const [newFieldName, setNewFieldName] = useState('');
  const headingId = useId();

  const fieldNames = Object.keys(schema.properties);

  return (
    <fieldset>
      <legend id={headingId}>{title}</legend>
      {fieldNames.length === 0 ? (
        <p className="empty-state">Sin campos declarados.</p>
      ) : (
        <div aria-labelledby={headingId}>
          <div className="schema-field" aria-hidden="true">
            <span>
              <strong>Campo</strong>
            </span>
            <span>
              <strong>Tipo</strong>
            </span>
            <span>
              <strong>Requerido</strong>
            </span>
            <span>
              <strong>Enum (coma)</strong>
            </span>
            <span />
          </div>
          {fieldNames.map((name) => {
            const def = schema.properties[name];
            const fieldId = `${headingId}-${name}`;
            return (
              <div className="schema-field" key={name}>
                <span>
                  <code>{name}</code>
                </span>
                <span>
                  <label htmlFor={`${fieldId}-type`} className="visually-hidden">
                    Tipo de {name}
                  </label>
                  <select
                    id={`${fieldId}-type`}
                    value={def.type}
                    disabled={readOnly}
                    onChange={(e) => onChange(updateFieldType(schema, name, e.target.value as FieldType))}
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </span>
                <span>
                  <label htmlFor={`${fieldId}-required`}>
                    <input
                      id={`${fieldId}-required`}
                      type="checkbox"
                      checked={schema.required.includes(name)}
                      disabled={readOnly}
                      onChange={(e) => onChange(toggleFieldRequired(schema, name, e.target.checked))}
                    />{' '}
                    requerido
                  </label>
                </span>
                <span>
                  <label htmlFor={`${fieldId}-enum`} className="visually-hidden">
                    Valores enum de {name}
                  </label>
                  <input
                    id={`${fieldId}-enum`}
                    type="text"
                    value={def.enum?.join(', ') ?? ''}
                    disabled={readOnly || def.type !== 'string'}
                    placeholder={def.type === 'string' ? 'valor1, valor2' : 'solo para string'}
                    onChange={(e) => onChange(updateFieldEnum(schema, name, e.target.value))}
                  />
                </span>
                <span>
                  {!readOnly && (
                    <button
                      type="button"
                      className="button danger small"
                      onClick={() => onChange(removeFieldFromSchema(schema, name))}
                      aria-label={`Eliminar campo ${name}`}
                    >
                      Eliminar
                    </button>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {!readOnly && (
        <div className="field-row" style={{ marginTop: 'var(--space-3)' }}>
          <label htmlFor={`${headingId}-new-field`}>Nuevo campo</label>
          <input
            id={`${headingId}-new-field`}
            type="text"
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
            placeholder="nombreDeCampo"
          />
          <button
            type="button"
            className="button secondary small"
            onClick={() => {
              if (!newFieldName.trim()) return;
              onChange(addFieldToSchema(schema, newFieldName.trim()));
              setNewFieldName('');
            }}
          >
            Añadir campo
          </button>
        </div>
      )}

      <label htmlFor={`${headingId}-additional`}>
        <input
          id={`${headingId}-additional`}
          type="checkbox"
          checked={schema.additionalProperties}
          disabled={readOnly}
          onChange={(e) => onChange({ ...schema, additionalProperties: e.target.checked })}
        />{' '}
        Permitir propiedades adicionales no declaradas
      </label>
    </fieldset>
  );
}
