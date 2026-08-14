/**
 * Validadores escritos a mano equivalentes a contracts/input.schema.json y
 * contracts/output.schema.json.
 *
 * Decisión (ver 15-registro-decisiones.md / notas de portafolio): no se usa
 * `ajv` en runtime porque `ajv.compile()` genera código con `new Function(...)`,
 * incompatible con una CSP estricta sin `unsafe-eval`. `ajv` solo se usa en
 * tests/contract/*.test.ts para comprobar que este validador manual no
 * diverge de los .schema.json.
 */

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

function ok(): ValidationResult {
  return { valid: true, errors: [] };
}

function fail(errors: ValidationIssue[]): ValidationResult {
  return { valid: false, errors };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const SCENARIO_ID_PATTERN = /^[a-z0-9-]+$/;

/** Valida una entrada `unknown` contra contracts/input.schema.json. */
export function validateInputEnvelope(value: unknown): ValidationResult {
  const errors: ValidationIssue[] = [];

  if (!isPlainObject(value)) {
    return fail([{ path: '', message: 'La entrada debe ser un objeto JSON.' }]);
  }

  const allowedKeys = new Set(['schemaVersion', 'scenarioId', 'payload', 'options']);
  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) {
      errors.push({ path: `/${key}`, message: `Propiedad no permitida: ${key}.` });
    }
  }

  for (const required of ['schemaVersion', 'scenarioId', 'payload', 'options']) {
    if (!(required in value)) {
      errors.push({ path: `/${required}`, message: `Falta el campo requerido "${required}".` });
    }
  }

  if ('schemaVersion' in value && value.schemaVersion !== '1.0.0') {
    errors.push({ path: '/schemaVersion', message: 'schemaVersion debe ser exactamente "1.0.0".' });
  }

  if ('scenarioId' in value) {
    const scenarioId = value.scenarioId;
    if (typeof scenarioId !== 'string') {
      errors.push({ path: '/scenarioId', message: 'scenarioId debe ser una cadena.' });
    } else if (scenarioId.length < 1 || scenarioId.length > 80) {
      errors.push({ path: '/scenarioId', message: 'scenarioId debe tener entre 1 y 80 caracteres.' });
    } else if (!SCENARIO_ID_PATTERN.test(scenarioId)) {
      errors.push({
        path: '/scenarioId',
        message: 'scenarioId solo admite minúsculas, números y guiones.',
      });
    }
  }

  if ('payload' in value) {
    const payload = value.payload;
    if (!isPlainObject(payload)) {
      errors.push({ path: '/payload', message: 'payload debe ser un objeto.' });
    } else if (Object.keys(payload).length > 200) {
      errors.push({ path: '/payload', message: 'payload no puede superar 200 propiedades.' });
    }
  }

  if ('options' in value) {
    const options = value.options;
    if (!isPlainObject(options)) {
      errors.push({ path: '/options', message: 'options debe ser un objeto.' });
    } else {
      const allowedOptionKeys = new Set(['deterministic']);
      for (const key of Object.keys(options)) {
        if (!allowedOptionKeys.has(key)) {
          errors.push({ path: `/options/${key}`, message: `Propiedad no permitida: ${key}.` });
        }
      }
      if (!('deterministic' in options)) {
        errors.push({ path: '/options/deterministic', message: 'Falta options.deterministic.' });
      } else if (typeof options.deterministic !== 'boolean') {
        errors.push({ path: '/options/deterministic', message: 'options.deterministic debe ser booleano.' });
      }
    }
  }

  return errors.length > 0 ? fail(errors) : ok();
}

const FINDING_SEVERITIES = new Set(['info', 'warning', 'error', 'critical']);
const RUN_STATUSES = new Set(['completed', 'partial', 'failed', 'cancelled']);

/** Valida una salida `unknown` contra contracts/output.schema.json. */
export function validateOutputEnvelope(value: unknown): ValidationResult {
  const errors: ValidationIssue[] = [];

  if (!isPlainObject(value)) {
    return fail([{ path: '', message: 'La salida debe ser un objeto JSON.' }]);
  }

  const allowedKeys = new Set(['schemaVersion', 'runId', 'status', 'summary', 'findings', 'evidence']);
  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) {
      errors.push({ path: `/${key}`, message: `Propiedad no permitida: ${key}.` });
    }
  }

  for (const required of ['schemaVersion', 'runId', 'status', 'summary', 'findings', 'evidence']) {
    if (!(required in value)) {
      errors.push({ path: `/${required}`, message: `Falta el campo requerido "${required}".` });
    }
  }

  if ('schemaVersion' in value && value.schemaVersion !== '1.0.0') {
    errors.push({ path: '/schemaVersion', message: 'schemaVersion debe ser exactamente "1.0.0".' });
  }

  if ('runId' in value) {
    const runId = value.runId;
    if (typeof runId !== 'string' || runId.length < 1 || runId.length > 100) {
      errors.push({ path: '/runId', message: 'runId debe ser una cadena de 1 a 100 caracteres.' });
    }
  }

  if ('status' in value && !RUN_STATUSES.has(value.status as string)) {
    errors.push({ path: '/status', message: 'status debe ser completed|partial|failed|cancelled.' });
  }

  if ('summary' in value) {
    const summary = value.summary;
    if (typeof summary !== 'string' || summary.length < 1 || summary.length > 500) {
      errors.push({ path: '/summary', message: 'summary debe tener entre 1 y 500 caracteres.' });
    }
  }

  if ('findings' in value) {
    const findings = value.findings;
    if (!Array.isArray(findings)) {
      errors.push({ path: '/findings', message: 'findings debe ser un array.' });
    } else if (findings.length > 1000) {
      errors.push({ path: '/findings', message: 'findings no puede superar 1000 elementos.' });
    } else {
      findings.forEach((finding, index) => {
        const path = `/findings/${index}`;
        if (!isPlainObject(finding)) {
          errors.push({ path, message: 'Cada finding debe ser un objeto.' });
          return;
        }
        const allowedFindingKeys = new Set([
          'ruleId',
          'severity',
          'message',
          'evidencePath',
          'suggestion',
        ]);
        for (const key of Object.keys(finding)) {
          if (!allowedFindingKeys.has(key)) {
            errors.push({ path: `${path}/${key}`, message: `Propiedad no permitida: ${key}.` });
          }
        }
        if (typeof finding.ruleId !== 'string') {
          errors.push({ path: `${path}/ruleId`, message: 'ruleId debe ser una cadena.' });
        }
        if (!FINDING_SEVERITIES.has(finding.severity as string)) {
          errors.push({ path: `${path}/severity`, message: 'severity inválida.' });
        }
        if (typeof finding.message !== 'string' || finding.message.length > 1000) {
          errors.push({ path: `${path}/message`, message: 'message debe tener máximo 1000 caracteres.' });
        }
        if (finding.evidencePath !== undefined) {
          if (typeof finding.evidencePath !== 'string' || finding.evidencePath.length > 500) {
            errors.push({ path: `${path}/evidencePath`, message: 'evidencePath inválido.' });
          }
        }
        if (finding.suggestion !== undefined) {
          if (typeof finding.suggestion !== 'string' || finding.suggestion.length > 2000) {
            errors.push({ path: `${path}/suggestion`, message: 'suggestion inválida.' });
          }
        }
      });
    }
  }

  if ('evidence' in value) {
    const evidence = value.evidence;
    if (!isPlainObject(evidence)) {
      errors.push({ path: '/evidence', message: 'evidence debe ser un objeto.' });
    } else {
      const allowedEvidenceKeys = new Set(['rulesVersion', 'scenarioId']);
      for (const key of Object.keys(evidence)) {
        if (!allowedEvidenceKeys.has(key)) {
          errors.push({ path: `/evidence/${key}`, message: `Propiedad no permitida: ${key}.` });
        }
      }
      if (typeof evidence.rulesVersion !== 'string') {
        errors.push({ path: '/evidence/rulesVersion', message: 'evidence.rulesVersion debe ser una cadena.' });
      }
      if (typeof evidence.scenarioId !== 'string') {
        errors.push({ path: '/evidence/scenarioId', message: 'evidence.scenarioId debe ser una cadena.' });
      }
    }
  }

  return errors.length > 0 ? fail(errors) : ok();
}
