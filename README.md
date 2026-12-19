# QUARKS ⚛️
### Explore. Build. Simulate. Understand Quantum Computing.

**QUARKS** is an interactive quantum computing platform designed to make quantum circuits easier to build, understand, and experiment with.

It brings visual quantum circuit design, editable OpenQASM, and simulation powered by a C++ engine compiled to WebAssembly into one unified environment.

Whether you're exploring your first qubit, learning quantum gates, or experimenting with quantum algorithms, QUARKS aims to make quantum computing more accessible and practical for students, learners, and developers.

---

## ✨ What is QUARKS?

Quantum computing is powerful, but getting started can be challenging. Understanding quantum circuits often requires learning mathematical concepts, programming languages, and specialised tools.

QUARKS aims to simplify that experience by bringing circuit construction, code-based editing, and simulation together.

Instead of switching between different tools, users can work with quantum circuits in a unified workspace.

## 🚀 Features

### 1. Visual Quantum Circuit Editor
- Build quantum circuits through an interactive visual interface.
- Add and manage qubits and classical registers.
- Work with supported quantum gates, including:
  - Pauli-X (X)
  - Pauli-Y (Y)
  - Pauli-Z (Z)
  - Hadamard (H)
  - Controlled-NOT (CNOT)
- Modify circuit operations and their parameters.
- Execute circuits using the simulation engine.

### 2. OpenQASM Integration
- Edit quantum circuits using OpenQASM-style code.
- Parse and validate supported OpenQASM syntax.
- Apply valid code changes to the circuit.
- Generate OpenQASM from supported visual circuits.
- Import and export supported circuit files.
- Keep visual editing and code editing connected through a shared circuit model.

*Note: OpenQASM compatibility is currently limited to the syntax and operations supported by the implementation.*

### 3. Quantum Simulation Engine
- Powered by a dedicated C++ quantum simulation engine.
- Compiled to WebAssembly using Emscripten.
- Designed to execute simulations locally in the browser.
- Reuses the existing C++ engine rather than maintaining a separate simulation implementation for each editor.

### 4. Accounts and Project Management
- Supabase-based authentication integration.
- Save and manage personal quantum circuit projects.
- Reopen and edit saved circuits.
- Autosave and project persistence.
- Manage project visibility.
- Explore publicly available projects through the project gallery.

*Live Supabase configuration and database security policies still require environment-level verification.*

### 5. Simulation and Experiment History
- Store experiment metadata and results associated with projects.
- Connect circuit execution with project persistence.

*A dedicated experiment-history browsing interface is not yet implemented.*

---

## 🧠 Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript |
| Build Tool | Vite |
| Styling | CSS |
| Quantum Engine | C++20 |
| Browser Execution | WebAssembly |
| Compilation | Emscripten |
| Build System | CMake, Ninja |
| Code Editing | OpenQASM parser and generator |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Testing | Vitest, CTest |

## 🏗️ Architecture

QUARKS uses a frontend and simulation-engine architecture.

```text
             QUARKS WORKSPACE
                    |
          +---------+---------+
          |                   |
     Visual Editor       OpenQASM Editor
          |                   |
          +---------+---------+
                    |
             Circuit Model
                    |
             Simulation Adapter
                    |
             WebAssembly Layer
                    |
              C++20 Engine
                    |
             Simulation Results
```

The frontend manages circuit editing and user interaction, while the C++ engine handles quantum simulation.

WebAssembly allows the compiled engine to run in the browser without requiring a separate simulation server.

The application also includes Supabase integration for authentication and project persistence.

## 🛠️ Getting Started

### Prerequisites

To build QUARKS locally, install:

- Git
- Node.js and npm
- CMake
- Ninja
- Emscripten SDK
- A C++20-compatible compiler

### 1. Clone the repository

```bash
git clone https://github.com/CodrBhavi/quarks.git
cd quarks
```

### 2. Configure Emscripten

Install and activate the Emscripten SDK, then verify the installation:

```bash
emcc --version
emcmake --version
```

### 3. Build the WebAssembly engine

From the repository root:

```bash
emcmake cmake -S . -B build/wasm -G Ninja -DCMAKE_BUILD_TYPE=Release -DQUANTUMLAB_BUILD_WASM=ON -DQUANTUMLAB_BUILD_TESTS=ON
```

Build the engine:

```bash
cmake --build build/wasm --parallel
```

### 4. Install frontend dependencies

```bash
npm ci --prefix frontend
```

### 5. Configure Supabase (optional for public browsing)

Create a local environment file at `frontend/.env.local`:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the public client key intended for frontend applications. Never expose a Supabase service-role key in frontend code.

The environment variable names must match those used by the current Supabase client implementation.

Apply the database migration using your configured Supabase environment:

```text
supabase/migrations/20261219120000_init_auth_projects.sql
```

Protected account and project features require a correctly configured Supabase environment.

### 6. Start the development server

```bash
npm run dev --prefix frontend
```

Open the local URL printed by Vite, usually:

```text
http://localhost:5173
```

**Windows PowerShell users:** If PowerShell blocks `npm.ps1`, use `npm.cmd` instead.

---

## 🧪 Testing

QUARKS includes frontend and WebAssembly testing infrastructure.

### Frontend checks

```bash
npm.cmd run typecheck --prefix frontend
npm.cmd test --prefix frontend
npm.cmd run build --prefix frontend
```

### WebAssembly tests

```bash
ctest --test-dir build/wasm --output-on-failure
```

### Latest recorded test results

| Test | Result |
|---|---|
| Frontend TypeScript typecheck | Passed |
| Frontend Vitest | 36 tests passed |
| Frontend production build | Passed |
| WebAssembly CTest | 3/3 passed |
| Live Supabase migration/RLS verification | Pending |
| Native C++ test suite | Not yet verified |

These results reflect the local implementation review conducted on December 19, 2026, and may change as development continues.

---

## 🗺️ Development Roadmap

QUARKS is actively evolving. The following areas represent ongoing and future development.

- [x] Interactive visual circuit editor
- [x] C++ quantum simulation engine
- [x] WebAssembly build and execution infrastructure
- [x] OpenQASM editing, parsing and code generation
- [x] Supabase authentication and project integration
- [x] Project persistence and public project gallery
- [ ] Python SDK and Pyodide-based execution
- [ ] Python source import and export
- [ ] Dedicated experiment-history interface
- [ ] Project duplication interface
- [ ] Circuit sharing and community features
- [ ] Live Supabase migration and RLS verification
- [ ] Expanded testing and local user validation

## 🔮 Future Vision

The long-term vision for QUARKS is to create a unified environment where anyone can explore quantum computing through visual experimentation and programming.

Potential future directions include:

- A more comprehensive quantum learning environment.
- Expanded quantum programming capabilities.
- Interactive algorithm experiments.
- Circuit analysis and debugging tools.
- A community-driven collection of quantum circuits.
- More advanced simulation and visualisation capabilities.

These are future directions, not claims about currently available functionality.

## 🤝 Contributing

QUARKS is an evolving project, and contributions, suggestions, testing, and feedback are welcome.

If you're interested in quantum computing, C++, WebAssembly, React, or educational technology, your feedback can help improve the platform.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run the relevant tests.
5. Submit a pull request describing your changes.

Please avoid changing the existing C++ engine or core editor architecture without first discussing the impact.

## 📬 Feedback and Contact

Found a bug, have an idea, or want to explore QUARKS?

- **GitHub:** https://github.com/CodrBhavi/quarks
- **Issues:** https://github.com/CodrBhavi/quarks/issues

Feedback from students, educators, quantum computing enthusiasts, and developers is especially valuable.

---

<p align="center">

**QUARKS — Making Quantum Computing More Accessible.** ⚛️

*Explore the quantum world. One circuit at a time.*

</p>
