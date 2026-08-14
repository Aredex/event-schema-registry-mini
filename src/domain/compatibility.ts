import type { Finding } from '../contracts/envelope';
import type { CompatibilityResult, EventJsonSchema, FieldDef } from './types';

/**
 * Reglas de compatibilidad backward propias de este proyecto (no son las de
 * ningún registro real como Confluent Schema Registry; son una definición
 * simplificada y documentada, pensada para ser explicable en 30-90s).
 *
 * "Backward compatible" aquí significa: los consumidores construidos contra
 * `oldSchema` pueden seguir procesando eventos producidos bajo `newSchema`
 * sin romperse, y los productores existentes no quedan obligados a enviar
 * datos que no tienen.
 *
 * Reglas que rompen compatibilidad (severity error|critical):
 * - Un campo requerido en `oldSchema` desaparece de `newSchema`.
 * - Un campo cambia de tipo entre ambas versiones.
 * - Un valor de enum usado por `oldSchema` deja de existir en `newSchema`.
 * - Un campo se vuelve requerido en `newSchema` sin serlo (o sin existir) en
 *   `oldSchema` (los productores existentes no lo envían).
 * - `newSchema` cierra `additionalProperties` y `oldSchema` tenía campos no
 *   declarados en `newSchema.properties` (quedarían rechazados).
 *
 * Reglas seguras (severity info):
 * - Añadir un campo opcional nuevo.
 * - Relajar un campo de requerido a opcional.
 * - Añadir valores nuevos a un enum existente.
 */

export const RULE_IDS = {
  REQUIRED_FIELD_REMOVED: 'REQUIRED_FIELD_REMOVED',
  FIELD_TYPE_CHANGED: 'FIELD_TYPE_CHANGED',
  ENUM_VALUE_REMOVED: 'ENUM_VALUE_REMOVED',
  NEW_REQUIRED_FIELD: 'NEW_REQUIRED_FIELD',
  ADDITIONAL_PROPERTIES_RESTRICTED: 'ADDITIONAL_PROPERTIES_RESTRICTED',
  FIELD_ADDED: 'FIELD_ADDED',
  FIELD_RELAXED: 'FIELD_RELAXED',
  ENUM_VALUE_ADDED: 'ENUM_VALUE_ADDED',
} as const;

function fieldsEqual(a: FieldDef, b: FieldDef): boolean {
  return a.type === b.type;
}

export interface CompatibilityReport {
  result: CompatibilityResult;
  findings: Finding[];
}

export function checkCompatibility(oldSchema: EventJsonSchema, newSchema: EventJsonSchema): CompatibilityReport {
  const findings: Finding[] = [];
  const oldProps = oldSchema.properties;
  const newProps = newSchema.properties;
  const oldRequired = new Set(oldSchema.required);
  const newRequired = new Set(newSchema.required);

  // 1. Campos requeridos que desaparecen.
  for (const field of oldSchema.required) {
    if (!(field in newProps)) {
      findings.push({
        ruleId: RULE_IDS.REQUIRED_FIELD_REMOVED,
        severity: 'critical',
        message: `El campo requerido "${field}" existía en la versión anterior y ya no está declarado.`,
        evidencePath: `/properties/${field}`,
        suggestion: 'Restaura el campo o publica una versión mayor coordinada con los consumidores.',
      });
    }
  }

  // 2. Cambios de tipo en campos presentes en ambas versiones.
  for (const [field, oldDef] of Object.entries(oldProps)) {
    const newDef = newProps[field];
    if (newDef && !fieldsEqual(oldDef, newDef)) {
      findings.push({
        ruleId: RULE_IDS.FIELD_TYPE_CHANGED,
        severity: 'critical',
        message: `El campo "${field}" cambió de tipo "${oldDef.type}" a "${newDef.type}".`,
        evidencePath: `/properties/${field}/type`,
        suggestion: 'Introduce un campo nuevo en lugar de cambiar el tipo de uno existente.',
      });
    }
  }

  // 3. Valores de enum eliminados.
  for (const [field, oldDef] of Object.entries(oldProps)) {
    const newDef = newProps[field];
    if (newDef && oldDef.enum && newDef.enum) {
      const removed = oldDef.enum.filter((value) => !newDef.enum?.includes(value));
      for (const value of removed) {
        findings.push({
          ruleId: RULE_IDS.ENUM_VALUE_REMOVED,
          severity: 'error',
          message: `El valor "${value}" del enum "${field}" ya no está permitido.`,
          evidencePath: `/properties/${field}/enum`,
          suggestion: 'Conserva los valores antiguos como aceptados o coordina la migración con los consumidores.',
        });
      }
    }
  }

  // 4. Campos nuevos que se vuelven requeridos sin serlo antes.
  for (const field of newSchema.required) {
    if (!oldRequired.has(field)) {
      findings.push({
        ruleId: RULE_IDS.NEW_REQUIRED_FIELD,
        severity: 'error',
        message: `El campo "${field}" es requerido en la nueva versión pero los productores existentes no lo envían.`,
        evidencePath: `/required/${field}`,
        suggestion: 'Márcalo como opcional o define un valor por defecto hasta que todos los productores lo emitan.',
      });
    }
  }

  // 5. additionalProperties se cierra y había campos no declarados en la nueva versión.
  if (oldSchema.additionalProperties && !newSchema.additionalProperties) {
    const undeclared = Object.keys(oldProps).filter((field) => !(field in newProps));
    if (undeclared.length > 0) {
      findings.push({
        ruleId: RULE_IDS.ADDITIONAL_PROPERTIES_RESTRICTED,
        severity: 'warning',
        message: 'La nueva versión cierra additionalProperties; campos no declarados serían rechazados.',
        evidencePath: '/additionalProperties',
        suggestion: 'Declara explícitamente los campos existentes antes de cerrar el schema.',
      });
    }
  }

  // 6. Campos opcionales añadidos (informativo).
  for (const field of Object.keys(newProps)) {
    if (!(field in oldProps)) {
      findings.push({
        ruleId: RULE_IDS.FIELD_ADDED,
        severity: 'info',
        message: `Campo nuevo "${field}" añadido de forma compatible.`,
        evidencePath: `/properties/${field}`,
      });
    }
  }

  // 7. Campos que pasan de requeridos a opcionales (informativo, es seguro).
  for (const field of oldSchema.required) {
    if (field in newProps && !newRequired.has(field)) {
      findings.push({
        ruleId: RULE_IDS.FIELD_RELAXED,
        severity: 'info',
        message: `El campo "${field}" pasó de requerido a opcional; es un cambio seguro.`,
        evidencePath: `/properties/${field}`,
      });
    }
  }

  // 8. Valores de enum añadidos (informativo).
  for (const [field, newDef] of Object.entries(newProps)) {
    const oldDef = oldProps[field];
    if (oldDef?.enum && newDef.enum) {
      const added = newDef.enum.filter((value) => !oldDef.enum?.includes(value));
      for (const value of added) {
        findings.push({
          ruleId: RULE_IDS.ENUM_VALUE_ADDED,
          severity: 'info',
          message: `Valor "${value}" añadido al enum "${field}"; es un cambio seguro.`,
          evidencePath: `/properties/${field}/enum`,
        });
      }
    }
  }

  const hasBreakingFinding = findings.some((f) => f.severity === 'error' || f.severity === 'critical');

  return {
    result: hasBreakingFinding ? 'incompatible' : 'compatible',
    findings,
  };
}
