import { describe, expect, it } from 'vitest';
import { applyScenarioToCatalog } from '../../src/domain/apply';
import { validateScenarioPayload } from '../../src/domain/scenarioPayload';
import { happyPathFixture } from '../../src/fixtures/happyPath';
import { adversarialFixture } from '../../src/fixtures/adversarial';
import { emptyCatalog } from '../../src/domain/types';

describe('applyScenarioToCatalog', () => {
  it('accumulates event types, versions and consumers into the registry catalog', () => {
    const { parsed } = validateScenarioPayload(happyPathFixture.payload);
    if (!parsed) throw new Error('fixture payload should parse');

    const { catalog, impact } = applyScenarioToCatalog(emptyCatalog(), parsed);

    expect(catalog.eventTypes).toHaveLength(1);
    expect(catalog.schemaVersions.map((v) => v.version).sort()).toEqual(['1.0.0', '1.1.0']);
    expect(catalog.consumers).toHaveLength(2);
    expect(impact.every((entry) => entry.result === 'compatible')).toBe(true);
  });

  it('does not duplicate entities when the same scenario is applied twice', () => {
    const { parsed } = validateScenarioPayload(happyPathFixture.payload);
    if (!parsed) throw new Error('fixture payload should parse');

    const first = applyScenarioToCatalog(emptyCatalog(), parsed);
    const second = applyScenarioToCatalog(first.catalog, parsed);

    expect(second.catalog.eventTypes).toHaveLength(1);
    expect(second.catalog.schemaVersions).toHaveLength(2);
    expect(second.catalog.consumers).toHaveLength(2);
  });

  it('accumulates a second, unrelated event type from another scenario', () => {
    const { parsed: happy } = validateScenarioPayload(happyPathFixture.payload);
    const { parsed: adversarial } = validateScenarioPayload(adversarialFixture.payload);
    if (!happy || !adversarial) throw new Error('fixtures should parse');

    const first = applyScenarioToCatalog(emptyCatalog(), happy);
    const second = applyScenarioToCatalog(first.catalog, adversarial);

    expect(second.catalog.eventTypes).toHaveLength(2);
    expect(second.impact.some((entry) => entry.result === 'incompatible')).toBe(true);
  });
});
