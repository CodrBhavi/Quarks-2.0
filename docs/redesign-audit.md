# QUARKS Frontend Redesign Audit & Architecture Plan

## 1. Repository Structure & Engine Boundary

```text
C:\Development\quarks\
├── CMakeLists.txt                       # PROTECTED — C++/WASM build config
├── include/quantumlab/*.hpp             # PROTECTED — C++ engine headers
├── src/*.cpp                            # PROTECTED — C++ simulator, measurement, validation, wasm_bindings
├── build/wasm/quantumlab_wasm.{mjs,wasm}# PROTECTED — Compiled WebAssembly module
├── web-demo/quantumlab-api.{js,d.ts}    # PROTECTED — JS/TS engine API contract
├── tests/wasm_binding_smoke.mjs         # WASM binding smoke verification
└── frontend/                            # REDESIGN SCOPE (React 19 + TypeScript + Vite 6 + Tailwind v4)
    ├── src/features/circuit/            # Existing circuit data model, registers, validation, examples, BV builder
    ├── src/services/simulation/         # QuantumLabWasmAdapter, SparseStateSimulator, ProductTensorSimulator
    ├── src/services/codegen/            # OpenQASM 3 & Qiskit-style Python generators
    ├── src/services/storage/            # JSON/CSV/SVG/PNG import/export helpers
    ├── src/components/qsphere/          # Existing Three.js / React Three Fiber 3D QSphere
    └── src/components/ui/               # shadcn/ui primitives (Radix UI)
```

## 2. Verified Data Flow

```text
User Interaction (Gate drag/click, Inspector edit, Wire menu, Toolbar Run)
  → React Frontend State (active: Circuit in App.tsx / EditorPage.tsx)
  → toEngineCircuit(circuit) converter (pure typed mapping)
  → QuantumLabWasmAdapter.simulate(input) [src/services/simulation/SimulationAdapter.ts]
      ├── numQubits <= 16 → createSimulator() → QuantumLab C++ / WebAssembly engine
      └── numQubits > 16  → ProductTensorSimulator (factorized) or SparseStateSimulator (sparse)
  → SimulationResult { statevector, probabilities, measurementCounts, snapshots, metadata }
  → Synchronized UI Panels:
      ├── Recharts Probability Distribution & Measurement Counts Histogram
      ├── Statevector Amplitude / Phase / Probability Table
      ├── Interactive 3D QSphere + State Diagnostics
      └── Live CodeMirror OpenQASM 3 & Python Code Panel
```

## 3. Baseline Findings (Pre-Redesign)

- **Strengths**:
  - QuantumLab C++/WASM engine is correct and passes `tests/wasm_binding_smoke.mjs`.
  - All core libraries were already installed (`tailwindcss` v4, Radix/shadcn UI, `lucide-react`, `framer-motion`, `sonner`, `react-resizable-panels`, `@uiw/react-codemirror`, `recharts`, `@react-three/fiber`, `three`, `wouter`, `vitest`).
  - Existing unit tests (`core.test.ts`, `bernsteinVazirani.test.ts`) pass (10/10).
- **Issues in the previous frontend**:
  - Monolithic `App.tsx` (1,053 lines) mixed routing, state, SVG rendering, charts, inspector, and policy pages.
  - All panels competed for space simultaneously on the Circuit Editor screen.
  - `CodePanel` rendered plain `<pre><code>` instead of the already-installed CodeMirror editor.
  - Notifications used a custom inline toast div instead of the already-installed `sonner` toast system.
  - No GHZ(3) starter example, no gate search/filter, no canvas zoom, no keyboard shortcut cheat-sheet (`?`), no Top-N results filter, no copy/paste for selected gates, and no beginner walkthrough modal.
  - Monolithic CSS with light/dark inconsistencies and no `prefers-reduced-motion` guard.

## 4. Redesign Architecture & Key Decisions

1. **Modular decomposition**: Split `App.tsx` into focused components under `src/lib/quarks/`, `src/components/layout/`, `src/components/editor/`, `src/components/onboarding/`, and `src/pages/`.
2. **Design system**: Midnight Navy (`#101827`), Slate Blue (`#202D40`), Quantum Cyan (`#65D5E8`), and Quantum Violet (`#A78BFA`), with crisp light-mode parity, local variable fonts (`Manrope`, `JetBrains Mono`), Lucide icons, and `prefers-reduced-motion`.
3. **Zero engine changes**: `QuantumLabWasmAdapter`, `features/circuit/model.ts`, `services/codegen/circuitCode.ts`, `services/storage/circuitFiles.ts`, and `components/qsphere/QSphere.tsx` are reused directly with zero modifications to any C++, header, WASM, or CMake file.
4. **Progressive disclosure**: Circuit Playground uses `react-resizable-panels` with a searchable Gate Library (left), zoomable Circuit Canvas (center top), Results workspace with Top-N filter (center bottom), and tabbed Inspector / Code (CodeMirror) / QSphere (right).
5. **Beginner onboarding**: 6 guided exercises (plus GHZ(3) & Bell pair) load real editable circuits into the Playground; a lightweight modal walkthrough is shown on first visit and replayable from Settings or the toolbar.
6. **Power-user ergonomics**: Command palette (`Ctrl/Cmd+K`), keyboard shortcut cheat-sheet (`?`), undo/redo (`Ctrl/Cmd+Z` / `Shift+Z`), copy/paste gate (`Ctrl/Cmd+C` / `Ctrl/Cmd+V`), save (`Ctrl/Cmd+S`), delete (`Delete`/`Backspace`), and autosaved local drafts.

## 5. Verification Plan

- Typecheck (`npm run typecheck`)
- Unit & Real WASM Adapter tests (`npm test`, including new `engineIntegration.test.ts` verifying `|0⟩`, `X|0⟩`, `H|0⟩`, `X·X|0⟩`, `CNOT`, `Bell`, `GHZ(3)`, and `Σp = 1`)
- Production Vite build (`npm run build`)
- WASM smoke test (`node tests/wasm_binding_smoke.mjs`)
- Protected engine file verification (`git diff -- src include web-demo/quantumlab-api.* build/wasm CMakeLists.txt` is empty, plus SHA-256 check against `build/engine-baseline.sha256`)
