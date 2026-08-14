import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runScenario } from '../../src/domain/runner';
import type { RunInput } from '../../src/contracts/envelope';

vi.mock('../../src/worker/workerClient', () => {
  return {
    EngineClient: class {
      run(input: unknown, onProgress?: (step: number, totalSteps: number) => void) {
        onProgress?.(1, 1);
        const output = runScenario(input as RunInput);
        return { requestId: 'req_test', promise: Promise.resolve(output) };
      }
      cancel() {
        /* no-op en el doble de prueba */
      }
      dispose() {
        /* no-op en el doble de prueba */
      }
    },
  };
});

// Import tras el mock para que App reciba el EngineClient falso.
const { App } = await import('../../src/ui/App');

afterEach(() => {
  cleanup();
});

describe('App (integration, engine mockeado)', () => {
  it('renders the hero and the initial empty result state', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /haz visible lo que normalmente falla en silencio/i })).toBeInTheDocument();
    expect(screen.getByText(/aún no hay resultado/i)).toBeInTheDocument();
  });

  it('runs the happy-path scenario from the hero CTA and shows a completed result', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('hero-run-cta'));

    await waitFor(() => expect(screen.getByTestId('run-status')).toHaveTextContent(/completada/i));
    const resultContent = screen.getByTestId('result-content');
    expect(resultContent).toBeInTheDocument();
    expect(within(resultContent).getByText(/compatible hacia atrás/i)).toBeInTheDocument();
  });

  it('shows failed status with typed findings for the invalid-input scenario', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('scenario-invalid-input'));
    await user.click(screen.getByTestId('run-scenario'));

    await waitFor(() => expect(screen.getByTestId('run-status')).toHaveTextContent(/con errores/i));
    const findings = screen.getByTestId('findings-list');
    expect(findings).toBeInTheDocument();
    expect(findings.textContent).toContain('INPUT_INVALID');
  });

  it('lets the visitor toggle local persistence consent', async () => {
    const user = userEvent.setup();
    render(<App />);
    const consentToggle = screen.getByTestId('persist-consent');
    expect(consentToggle).not.toBeChecked();
    await user.click(consentToggle);
    expect(consentToggle).toBeChecked();
  });
});
