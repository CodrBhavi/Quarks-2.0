# QUARKS on Windows: local setup, build and verification

Verified on 2026-12-19 on Windows (`Microsoft Windows NT 10.0.26300.0`, Windows PowerShell 5.1) from the real repository at `C:\Development\quarks`, commit `a5883b3aeabe9a95e80b0880c9355f023bbf6e04` (`main`).

This document records what was installed, how the actual project is wired, what was executed, and what remains outside the verified scope. No runtime application code or C++ engine code was changed.

## Start the application

From File Explorer, double-click [`run-quarks.bat`](../run-quarks.bat), or run it from a terminal.

- The launcher is at `C:\Development\quarks\run-quarks.bat`.
- It is safe to run again while the app is already up: if `http://127.0.0.1:5173/` is answering, it reuses that server and exits successfully.
- When the compiled engine is current, it prints `WebAssembly engine is up to date; skipping rebuild.` and goes straight to Vite.
- If the engine is missing, the frontend packages are missing, or an engine input (`src/`, `include/`, `CMakeLists.txt`) is newer than both engine artifacts, it calls [`build-quarks.bat`](../build-quarks.bat).
- It starts Vite at **http://127.0.0.1:5173/** and opens the default browser. Set `QUARKS_NO_BROWSER=1` to suppress that browser launch. Keep the terminal open and press `Ctrl+C` to stop the server; the first browser tab may be closed normally.
- `run-demo.bat` is retained as a compatibility wrapper around `run-quarks.bat`.

For a full rebuild, locked dependency reinstall, engine tests, frontend tests, typecheck and production bundle, run [`build-quarks.bat`](../build-quarks.bat). Set `QUARKS_NO_PAUSE=1` for unattended/CI use so a failure returns immediately instead of waiting for a key press.

## Installed and verified environment

| Component | Verified version | Source / location | Notes |
|---|---|---|---|
| Windows | Windows NT 10.0.26300.0 | this machine | No administrator elevation was needed. |
| Git | 2.56.0.windows.4 | pre-installed at `C:\Program Files\Git\cmd\git.exe` | `git clone` was given a command-local OpenSSL backend because Schannel failed in this environment. No global Git TLS setting was changed. |
| Node.js | v24.22.1 | pre-installed at `C:\Program Files\nodejs\node.exe` | Used by Vite, Vitest, CTest and the WASM API probe. |
| npm | 11.19.1 | pre-installed at `C:\Program Files\nodejs\npm.cmd` | Always invoked as `npm.cmd`; PowerShell execution policy was not changed. |
| Python | 3.14.9 | pre-installed under `AppData\Local\Programs\Python\Python314` | Used only to install Ninja into an ignored project-local directory. |
| CMake | 4.5.0 | pre-installed at `C:\Program Files\CMake\bin\cmake.exe` | Meets the project's declared minimum 3.20. |
| Ninja | 1.13.0 (`ninja.exe --version` reports `1.13.0.git.kitware.jobserver-pipe-1`) | **Added locally** via `python -m pip install --target .tools\pythonpkgs ninja==1.13.0` at `C:\Development\quarks\.tools\pythonpkgs\bin\ninja.exe` | Project `.tools/` is git-ignored. No system-wide Ninja/PATH change was made. Override with `QUARKS_NINJA` if desired. |
| Emscripten SDK | **7.0.5**, installed and activated | **Added** official SDK at `C:\Development\emsdk` (`emsdk` repo commit `7f4280111b8477703938110161e480c85229f710`) | Installed with `emsdk.bat install 7.0.5` then `emsdk.bat activate 7.0.5`. This was the latest stable release in the SDK's own tags at setup time. |
| Emscripten compiler/linker | `emcc` 7.0.5 (build `8a4769663e53a3b44b1da03809cb079b45e032a4`); Clang `24.0.0git`; wasm-ld `LLD 24.0.0` | `C:\Development\emsdk\upstream\emscripten\emcc.exe`, `C:\Development\emsdk\upstream\bin\clang.exe`, `wasm-ld.exe` | C++20 is compiled to WebAssembly. Emscripten's bundled Node 24.19.0 and Python 3.13.3 are configured in `C:\Development\emsdk\.emscripten`. |
| Native Windows compiler | Not installed / not required for this run | No MSVC `cl`, MinGW `g++`, or native Ninja on PATH was found initially | Emscripten's Clang is the C++ toolchain used. A native MSVC/MinGW build was not performed; the compiled C++20 tests were executed as WebAssembly under Node. |

### Environment activation and PATH

`emsdk.bat activate 7.0.5` selects the SDK in `C:\Development\emsdk\.emscripten`. Emscripten is not injected into every new terminal. Both batch scripts activate it for their own process with `call C:\Development\emsdk\emsdk_env.bat`; this adds the SDK and Emscripten directories to that process's PATH and sets `EMSDK`, `EMSDK_NODE`, `EMSDK_PYTHON` and `EM_CONFIG`. The scripts also set the build process's `TEMP`/`TMP` to the ignored `build\emscripten-temp` directory.

No user or system PATH entries were overwritten, no execution policy or security setting was changed, and no global npm packages were installed. If the SDK is moved, set `QUARKS_EMSDK_ENV` to the full path of its `emsdk_env.bat`.

## Project wiring found by inspection

- **Frontend entry point:** `frontend/index.html` loads `frontend/src/main.tsx`, which mounts `App.tsx`. `frontend/vite.config.ts` sets React and Tailwind Vite plugins, root `frontend/`, output `frontend/dist`, and a strict dev server at `127.0.0.1:5173`.
- **Framework/dependencies:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Three.js/React Three Fiber and other packages are pinned through `frontend/package-lock.json` (lockfile v3). `package.json` places the direct dependencies in `devDependencies`; they are build-time bundled into the static app. There is no backend server.
- **C++ engine:** C++20 static library `quantumlab_core` built from `src/simulator.cpp`, `src/measurement.cpp`, `src/validation.cpp` and public headers in `include/quantumlab/`. `src/wasm_bindings.cpp` is the Embind entry point; `EMSCRIPTEN_BINDINGS(quantumlab_module)` exports `simulateCircuit` and `getProtocolVersion`.
- **Engine gate set found in code:** X, Y, Z, H, S, SDG, T, TDG, RX/RY/RZ, CNOT, CZ, SWAP, CCNOT, MEASURE, conditional X/Z, with state snapshots and seeded measurement counts. The dense C++ path in the editor covers up to 16 qubits. Above 16, TypeScript fallbacks (sparse or product-tensor) are used instead of the C++ engine; they are not C++ WASM execution.
- **Qiskit/OpenQASM scope:** the application generates OpenQASM 3 text and Qiskit-style Python for display/download. There is no Qiskit Python dependency and no QASM/Qiskit execution backend. Verified code generation is therefore representation/export, not quantum-hardware or Qiskit execution.
- **CMake options actually defined:** `QUANTUMLAB_BUILD_WASM`, `QUANTUMLAB_BUILD_TESTS`, `QUANTUMLAB_ENABLE_SANITIZERS`. The WASM option requires Emscripten; with tests on, CTest also builds C++ test executables and a binding smoke test to run under Node.
- **WASM compile/link:** Emscripten's `emcmake` supplies the toolchain. The `quantumlab_wasm` target uses `--bind`, `-sMODULARIZE=1`, `-sEXPORT_ES6=1`, `-sEXPORT_NAME=createQuantumLabModule`, `-sALLOW_MEMORY_GROWTH=1`, `-sENVIRONMENT=web,worker,node`, exceptions enabled in both compile and link flags, and output suffix `.mjs`. Plain `-G Ninja` could not find Ninja here, so the verified scripts pass `-DCMAKE_MAKE_PROGRAM=...\ninja.exe`.
- **Engine outputs expected by the app:** `build/wasm/quantumlab_wasm.mjs` and its sibling `build/wasm/quantumlab_wasm.wasm`. Building directly with `-B build/wasm` puts them in the expected place; no copying step is needed.
- **How the frontend loads WASM:** `frontend/src/services/simulation/SimulationAdapter.ts` imports `createSimulator` from `web-demo/quantumlab-api.js` (using `../../../../web-demo/...`). The API imports `../build/wasm/quantumlab_wasm.mjs`; its generated ESM factory fetches the sibling `.wasm`. `frontend/vite.config.ts` allows the project root (including `../build/wasm` and `../web-demo`) through `server.fs.allow`. Vite rewrites the binary reference to `/@fs/C:/Development/quarks/build/wasm/quantumlab_wasm.wasm`, which was confirmed to return HTTP 200 with `Content-Type: application/wasm` and 192,995 bytes. The production build emitted the hashed binary into `frontend/dist/assets/`.
- **Large-circuit paths (inspected/tested separately):** `SparseStateSimulator.ts` and `ProductTensorSimulator.ts` are TypeScript fallbacks. The product-tensor Bernstein-Vazirani exhaustive test passed; these are not evidence that larger circuits run in C++ WASM.

## Actual build commands used

The reproducible form is packaged in `build-quarks.bat`. Its engine steps are equivalent to:

```bat
call C:\Development\emsdk\emsdk_env.bat
cd /d C:\Development\quarks
set "TEMP=C:\Development\quarks\build\emscripten-temp"
set "TMP=%TEMP%"
emcmake cmake -S C:\Development\quarks -B C:\Development\quarks\build\wasm -G Ninja -DCMAKE_MAKE_PROGRAM=C:\Development\quarks\.tools\pythonpkgs\bin\ninja.exe -DCMAKE_BUILD_TYPE=Release -DQUANTUMLAB_BUILD_WASM=ON -DQUANTUMLAB_BUILD_TESTS=ON
cmake --build build\wasm --parallel
ctest --test-dir build\wasm --output-on-failure
```

Frontend steps actually executed:

```text
cd C:\Development\quarks\frontend
npm.cmd ci --no-audit --no-fund
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev
```

The full `build-quarks.bat` was executed after it was written: exit code 0. Its second engine build reported `ninja: no work to do.` because the engine was already current, then reran CTest, reinstalled 355 npm packages from the lockfile in about 21 seconds, reran all frontend checks, and rebuilt `frontend/dist`.

## Verified results

### C++20 -> WebAssembly build and generated files

Status: **success** (exit code 0). The initial build compiled with the following non-fatal warning from the newer Emscripten SDK: `src/wasm_bindings.cpp:27:18: warning: 'typeof' is deprecated: Use typeOf() instead. [-Wdeprecated-declarations]`. No engine source was changed for this warning.

| File in `C:\Development\quarks\build\wasm` | Size | Purpose |
|---|---:|---|
| `quantumlab_wasm.mjs` | 61,738 bytes | Emscripten ES module loader/Embind wrapper; frontend import target |
| `quantumlab_wasm.wasm` | 192,995 bytes | Compiled C++20 quantum engine |
| `libquantumlab_core.a` | 97,424 bytes | Compiled static core archive |
| `quantumlab_core_tests_wasm.js` / `.wasm` | 62,082 / 242,840 bytes | C++ core tests compiled as WASM for Node |
| `quantumlab_bernstein_vazirani_tests_wasm.js` / `.wasm` | 62,284 / 219,245 bytes | Compiled exhaustive Bernstein-Vazirani C++ test |

Engine contents: SHA-256 `52f969c2696dedcea74c0cefe2bb0d2c1bdcf6f5acdda19568ae7ea49e44bb7e` for `.mjs` and `704a107ff3516e98295ecf92713a3b2e4566200b7b783fb0b68b3a0464f1d93d` for `.wasm`. Starting with `run-quarks.bat` left both timestamps and hashes unchanged.

### CTest (compiled native-like WASM tests executed by Node)

`ctest --test-dir build/wasm --output-on-failure`: **3/3 passed**, exit code 0.

1. `quantumlab_wasm_core_tests` — `QuantumLab tests: all 94 checks passed.` (statevector/gates, probabilities, seeded measurement, snapshots, validation, resource limits, etc.)
2. `quantumlab_bernstein_vazirani_tests_wasm` — `Passed all 2044 Bernstein-Vazirani secrets for n=2..10 (tolerance 1e-10).`
3. `quantumlab_wasm_binding_smoke` — `QuantumLab WASM binding smoke tests passed.` (Embind exports, Bell probabilities/amplitudes, snapshots, seeded counts, invalid-gate and invalid-CNOT errors).

### Direct public WASM API probe

A Node ESM probe imported the real `web-demo/quantumlab-api.js` and loaded the generated `build/wasm` module. It ran one-qubit circuits with `include_statevector: true`, snapshots on, `measurement_shots: 10000`, `seed: 42`.

| Circuit | Statevector probabilities `[P(0), P(1)]` | Real amplitudes | 10,000-shot counts | Result |
|---|---|---|---|---|
| H on one qubit | `[0.5000000000000001, 0.5000000000000001]` | `[0.7071067811865476, 0.7071067811865476]`, imaginary `[0, 0]` | `0`: 4978, `1`: 5022 | Passes exact 1e-12 probability/amplitude assertions; within statistical expectation for 50/50. |
| X on one qubit | `[0, 1]` | `[0, 1]`, imaginary `[0, 0]` | `1`: 10000 | Exact deterministic flip to `|1⟩`. |

Each response had protocol version 1, `success: true`, one snapshot, and `error: null`.

### Browser UI verification (Brave via desktop automation)

The app loaded at `http://127.0.0.1:5173/` from the Vite dev server. Dashboard rendered, **Create new circuit** opened the editor, palette and SVG wires rendered, and the results area showed `QuantumLab C++ / WebAssembly`. Exercises were performed in a separate Brave window opened for this task; the pre-existing browser window was left alone. The final circuit draft remains in that test window's local browser storage only.

| UI action | Observed result |
|---|---|
| Click `Create new circuit` | Blank editor rendered with 2 qubits, 2 classical bits, 0 operations. Live OpenQASM showed `qubit[2] q; bit[2] c;`. |
| Select **H** in palette, click q[0] target | H gate placed on q[0]; operations count 1. Live preview reported `Simulation complete · QuantumLab C++ / WebAssembly`. Basis rows showed `|00⟩` and `|01⟩` each at `50.00%` and the other two `0.00%`; 2-qubit state folded to all outcomes `00`, `01`. |
| Open q[1] wire options and invoke **Delete this qubit** | Circuit reduced to 1 qubit / 1 operation, OpenQASM `qubit[1] q; h(q[0]);`. Live state rows: `|0⟩` amplitude `0.707 + 0.000i`, probability **50.00%**; `|1⟩` amplitude `0.707 + 0.000i`, probability **50.00%**. QSphere right panel showed Norm `1.000000`, entropy `1.000 bits`, occupied states `2 / 2`. |
| Click **Run** for the H circuit | Toast: `QuantumLab WASM simulation completed · 1024 shots. No quantum hardware was used.`; status returned Simulation complete. |
| Switch results to **Counts** | For the default seeded 1,024 shots: `0` = **519 · 50.7%**, `1` = **505 · 49.3%** (sum 1,024). These are sampled counts, not expected probabilities; the State tab holds the exact ideal 50/50 distribution. |
| Select H and delete it, arm **X**, click q[0] | X gate placed on q[0]; generated code changed live to `x(q[0]);`. Auto preview completed via C++/WebAssembly. Counts showed `1` = **1024 · 100.0%**. State tab sorted `|1⟩` amplitude `1.000 + 0.000i` **100.00%**, `|0⟩` amplitude `0.000 + 0.000i` **0.00%**. QSphere showed norm `1.000000`, entropy `0.000 bits`, most probable `|1⟩ · 100.00%`. |
| Reload the page while served by `run-quarks.bat` | One-qubit X circuit was recovered from the browser draft and again showed `Simulation complete · QuantumLab C++ / WebAssembly`, `|1⟩` 100.00%, `|0⟩` 0.00%. |

The progress/state values above were read from the live browser accessibility tree; screenshots were also inspected for dashboard, editor, placement, QSphere and toast rendering. Gate placement was exercised through the UI's click-to-arm workflow and wire-option editor. The source has HTML drag/drop handlers (`draggable`, `onDragStart`, `onDrop`), but an OS-level drag gesture was not separately automated, so drag-and-drop is code-inspected rather than independently verified here. Likewise, not every supported gate/export format was clicked through the UI; the C++ core test suite covers the broader gate/protocol surface.

### Frontend verification

- `npm.cmd ci --no-audit --no-fund`: **success**, 355 packages from `frontend/package-lock.json`.
- `npm.cmd test -- --reporter=verbose`: **2 test files passed, 10 tests passed**, exit code 0.
  - `core.test.ts`: 8 passed, including the real WASM adapter, exact ideal probabilities, trajectory estimates, seeded counts, model, code generation, import/export.
  - `bernsteinVazirani.test.ts`: 2 passed, including all 2,044 secrets for n=2..10 via the TypeScript product-tensor fallback and a random 27-bit-secret/28-total-qubit run at 1024 shots.
- `npm.cmd run typecheck`: **success**, exit code 0.
- `npm.cmd run build`: **success**, exit code 0, 2,858 modules transformed. Outputs included `frontend/dist/index.html` (1.53 kB), `assets/index-B-esif_F.css` (116.99 kB), `assets/index-D0yPPLZz.js` (913.70 kB), `assets/QSphere-OyqvTrt9.js` (952.53 kB) and `assets/quantumlab_wasm-BjGp0GN5.wasm` (193.00 kB).

Key installed frontend versions from `npm ls --depth=0`: `react@19.3.1`, `react-dom@19.3.1`, `typescript@5.8.3`, `vite@6.4.5`, `vitest@5.0.5`, `@vitejs/plugin-react@4.7.0`, `tailwindcss@4.3.3`, `@tailwindcss/vite@4.3.3`, `three@0.186.1`, `@react-three/fiber@9.8.2`, `@react-three/drei@10.7.9`, `recharts@2.15.4`, `lucide-react@0.468.0`, `wouter@3.13.0`, `zod@3.25.76`, `jsdom@30.1.3`, `@testing-library/react@16.3.3`. The lockfile is authoritative for all 355 installed packages.

### What `run-quarks.bat` did in the final check

1. No process was listening on port 5173.
2. It checked the artifact timestamps against `src/`, `include/`, and `CMakeLists.txt`, found them current, printed the skip message, and did not invoke Emscripten or recompile anything.
3. Vite reported `VITE v6.4.5 ready in 439 ms` and `Local: http://127.0.0.1:5173/`.
4. A second invocation detected the live title containing `QUARKS`, printed `Already running at http://127.0.0.1:5173/`, and exited 0. The `run-demo.bat` compatibility wrapper did the same.
5. Browser reload succeeded against that server; wasm requests were HTTP 200 `application/wasm`.

## Troubleshooting and minimal repository changes

### Git clone transport

The first GitHub probe using Git's default Schannel backend failed with `schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS`. Cloning with a per-command `-c http.sslBackend=openssl` succeeded. The same one-shot setting was used to clone the official emsdk repository. No global TLS configuration was written. Windows' bundled Schannel `curl.exe` had the same credential error for external HTTPS, but Emscripten's Python downloader worked for the SDK; the final launcher's `curl.exe` use is local HTTP only.

### Frontend tests were stale/broken against the real engine

Initial `npm.cmd test` after building WASM had 2 failing tests out of 10. This was diagnosed, not skipped. Only `frontend/src/features/circuit/core.test.ts` was updated:

1. **WASM could not load in jsdom:** the global Vitest environment is `jsdom`; Emscripten's Node-compatible loader tried to read a URL-shaped path as a local file. This suite uses no DOM APIs, so a file-level `// @vitest-environment node` now runs it under Node, where the real `.wasm` loads from disk.
2. **Stale mock assertion:** the test asserted `isMock === true`, but `SimulationAdapter` now reports the real engine with `isMock: false` / `engine: "QuantumLab C++ / WebAssembly"`. The assertion now checks that real-engine contract.
3. **Measured circuits are trajectory estimates:** the old test expected exact 0.5 probabilities from the H and Bell presets within 1e-10, even though those presets contain explicit `MEASURE` gates. Per `docs/protocol-v1.md` and the adapter, such circuits return sampled trajectory averages; for example the Bell test's 1,000 seeded shots gave counts `00`:486, `11`:514 and averaged probabilities `[0.486, 0, 0, 0.514]`. The test now asserts exact ideal statevector probabilities on measurement-free variants, and separately asserts trajectory-mode metadata, normalized statistical estimates, correlation-only Bell outcomes and consistent counts for measured variants.

No production TypeScript, React, C++ or CMake file was changed. The test now validates the actual non-mock contract instead of an earlier implementation.

### Remaining non-fatal warnings

- Emscripten 7.0.5 deprecation warning for `value.typeof()` in `src/wasm_bindings.cpp:27`; compilation/linking succeeded.
- Vite production build warns that Emscripten's loader references Node's `node:module`, which Vite externalizes for browser output, and that some chunks exceed 500 kB after minification. The production build completed and emitted the WASM asset. Browser verification in this run used the dev server, not a separately hosted production preview.
- npm reports the existing `recharts@2.15.4` deprecation notice and that `esbuild@0.25.12` has an install script not covered by npm's allowScripts policy. `npm.cmd ci` exited 0 and esbuild/Vite/Vitest subsequently worked; no policy or security setting was changed.

## Remaining scope notes

- The running browser-verified path is the C++20 WebAssembly dense simulator through the React/Vite editor for up to 16 qubits. The >16-qubit TypeScript fallback tests pass for their covered cases, but those circuits are not executed by the C++ engine.
- This is an ideal statevector simulator: no hardware noise, hardware execution, accounts/cloud backend, arbitrary classical expressions or transpilation. Qiskit/OpenQASM is text generation only.
- No native MSVC/MinGW binary was built or tested, and no production static preview/browser run or physical drag gesture was separately exercised. The automated launches set `QUARKS_NO_BROWSER=1`, so the default-browser auto-open switch (`--open` / `start`) is wired in the script but was not itself asserted; the page it launches was verified in Brave. These are not blockers to the one-click Vite application verified above.

## Files added or changed

| File | Status | Purpose |
|---|---|---|
| [`run-quarks.bat`](../run-quarks.bat) | Added | One-click launcher; reuse/skip/rebuild detection, dev server start, optional browser open. |
| [`build-quarks.bat`](../build-quarks.bat) | Added | Complete Windows bootstrap/build/test script for engine, WASM and frontend. |
| [`run-demo.bat`](../run-demo.bat) | Updated | Thin compatibility wrapper to the new launcher. |
| [`frontend/src/features/circuit/core.test.ts`](../frontend/src/features/circuit/core.test.ts) | Updated | Correct Vitest runtime and expectations for the real WASM/trajectory contract. |
| [`docs/WINDOWS_SETUP.md`](WINDOWS_SETUP.md) | Added | This setup, usage and verification record. |
| `README.md` | Updated | Windows launcher sections point to the new scripts and this document. |

Generated directories `build/`, `.tools/`, `frontend/node_modules/` and `frontend/dist/` are already ignored by the repository and remain local. No commit or push was requested or made.
