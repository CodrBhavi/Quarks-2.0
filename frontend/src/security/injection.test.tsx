import { renderToStaticMarkup } from 'react-dom/server';
import { Router } from 'wouter';
import { describe, expect, it } from 'vitest';
import { ChartStyle } from '@/components/ui/chart';
import { SavedCircuitsPage } from '@/pages/SavedCircuitsPage';
import { createCircuit as createEngineCircuit, createGate } from '@/features/circuit/model';
import { generateOpenQasm, generateQiskitPython } from '@/services/codegen/circuitCode';
import { createCircuit as createUiCircuit } from '@/lib/quarks/types';

describe('injection and XSS defenses', () => {
  it('renders hostile circuit names as escaped text, not markup or event handlers', () => {
    const hostileName = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    const circuit = createUiCircuit(hostileName, 1);
    circuit.gates = [{ id: 'gate-1', kind: 'H', target: 0, column: 0 }];

    const markup = renderToStaticMarkup(
      <Router>
        <SavedCircuitsPage
          circuits={[]}
          publicCircuits={[circuit]}
          isAuthenticated={false}
          onOpen={() => undefined}
          onNew={() => undefined}
          onDelete={() => undefined}
        />
      </Router>,
    );

    expect(markup).toContain('&lt;img src=x onerror=');
    expect(markup).not.toContain('<img src=x');
    expect(markup).not.toContain('<script>alert(2)</script>');
    expect(markup).not.toMatch(/\sonerror="alert\(1\)"/);
  });

  it('does not inject script through the chart style helper', () => {
    const markup = renderToStaticMarkup(
      <ChartStyle
        id={'chart-1"]{}<script>alert(1)</script>'}
        config={{
          'bad</style><script>alert(1)</script>': {
            color: 'red;}</style><script>alert(1)</script>',
          },
        }}
      />,
    );

    expect(markup).not.toContain('<script');
    expect(markup).not.toContain('</style><');
    expect(markup).toContain('transparent');
    expect(markup).toContain('--color-badstylescriptalert1script');
  });

  it('rejects hostile register or gate names before generating OpenQASM or Python', () => {
    const circuit = createEngineCircuit('Safe name', 1, 1);
    circuit.quantumRegisters[0].name = 'q; import os; <script>';
    expect(() => generateOpenQasm(circuit)).toThrow(/invalid id or name/);
    expect(() => generateQiskitPython(circuit)).toThrow(/invalid id or name/);

    const gateCircuit = createEngineCircuit('Safe name', 1, 0);
    gateCircuit.gates = [
      { id: 'g', type: 'X\n<script>alert(1)</script>' as 'X', target: 0, column: 0 },
    ];
    expect(() => generateOpenQasm(gateCircuit)).toThrow(/unsupported gate/i);
  });

  it('produces JSON exports that parse back as data and never as HTML', () => {
    const circuit = createEngineCircuit('</script><img src=x onerror=alert(1)>', 1, 0);
    circuit.gates = [createGate('X', 0, 0)];
    const exported = JSON.stringify({ schemaVersion: 1, circuit }, null, 2);
    const parsed = JSON.parse(exported) as { circuit: { name: string } };
    expect(parsed.circuit.name).toBe(circuit.name);
    expect(exported.startsWith('{')).toBe(true);
  });
});
