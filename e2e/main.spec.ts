import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Recorrido principal (30/90s) + 2 casos límite/adversariales, como
 * sustituto automático de las "5 pruebas observadas" con usuarios reales
 * que no fue posible convocar en este ciclo de trabajo (ver BRIEF sección 0,
 * punto 15, y 13-presentacion-portafolio.md).
 */

test.describe('Recorrido principal (30s): ejecutar el fixture precargado', () => {
  test('el CTA del hero ejecuta el caso feliz y muestra el resultado sin red obligatoria', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (req) => requests.push(req.url()));

    await page.goto('/');

    await expect(page.getByRole('heading', { name: /haz visible lo que normalmente falla en silencio/i })).toBeVisible();
    await expect(page.getByText(/aún no hay resultado/i)).toBeVisible();

    await page.getByTestId('hero-run-cta').click();

    await expect(page.getByTestId('run-status')).toHaveText(/completada/i, { timeout: 10_000 });
    await expect(page.getByTestId('result-content')).toContainText(/compatible hacia atrás/i);

    // Nada debería salir del dispositivo: solo peticiones al mismo origen (documento, JS, CSS, worker).
    const external = requests.filter((url) => !url.startsWith(page.url().split('/').slice(0, 3).join('/')));
    expect(external).toEqual([]);
  });
});

test.describe('Recorrido principal (90s): abrir evidencia, cambiar un parámetro y exportar', () => {
  test('editar el schema candidato cambia el resultado y se puede exportar la evidencia', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('run-scenario').click();
    await expect(page.getByTestId('run-status')).toHaveText(/completada/i, { timeout: 10_000 });

    // Cambiar un parámetro: eliminar el campo requerido "currency" de la versión candidata.
    await page.getByLabel('Eliminar campo currency').click();
    await page.getByTestId('run-scenario').click();

    await expect(page.getByTestId('run-status')).toHaveText(/con errores|completada/i, { timeout: 10_000 });
    const findings = page.getByTestId('findings-list');
    await expect(findings).toContainText('REQUIRED_FIELD_REMOVED');
    await expect(findings).toContainText(/CONSUMER_AFFECTED/);

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-run').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^event-schema-registry-mini-run-.*\.json$/);
  });
});

test.describe('Casos límite / adversariales', () => {
  test('el escenario de entrada inválida señala varios paths sin romper la app', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('scenario-invalid-input').click();
    await page.getByTestId('run-scenario').click();

    await expect(page.getByTestId('run-status')).toHaveText(/con errores/i, { timeout: 10_000 });
    const findings = page.getByTestId('findings-list');
    await expect(findings.locator('li')).toHaveCount(2);
  });

  test('el escenario hostil se muestra como texto plano, nunca se ejecuta', async ({ page }) => {
    let dialogFired = false;
    page.on('dialog', () => {
      dialogFired = true;
    });

    await page.goto('/');
    await page.getByTestId('scenario-adversarial').click();
    await page.getByTestId('run-scenario').click();

    await expect(page.getByTestId('run-status')).toHaveText(/completada/i, { timeout: 10_000 });
    await expect(page.getByTestId('findings-list')).toContainText('FIELD_TYPE_CHANGED');
    // El nombre hostil del consumidor se ve como texto, no ejecuta ningún script/alert.
    await expect(page.getByTestId('impact-graph')).toContainText('javascript:alert(document.cookie)');
    expect(dialogFired).toBe(false);
  });

  test('cancelar una ejecución en curso deja el estado en "cancelada"', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('run-scenario').click();
    await page.getByTestId('cancel-run').click();
    await expect(page.getByTestId('run-status')).toHaveText(/cancelada/i, { timeout: 10_000 });
  });
});

test.describe('Accesibilidad', () => {
  test('la página de inicio no tiene violaciones críticas/serias de axe', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page }).include('body').analyze();
    const seriousOrWorse = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(seriousOrWorse, JSON.stringify(seriousOrWorse, null, 2)).toEqual([]);
  });

  test('el recorrido principal es completable solo con teclado', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('hero-run-cta').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('run-status')).toHaveText(/completada/i, { timeout: 10_000 });
  });
});
