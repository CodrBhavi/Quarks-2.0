# Editable OpenQASM

The Code panel edits a subset of OpenQASM 3. Visual edits continue to use the
existing circuit model. Applying valid source replaces the active circuit's
operations and registers through the same model and undo history. Invalid
source remains a draft. A warning appears if the visual circuit changes while
a source draft is open.

## Local use

Launch QUARKS with `run-quarks.bat` on Windows. Open the editor, select Code,
and edit the OpenQASM tab. Use Apply to update the canvas or Reset to discard
the draft. Open or drop a `.qasm` file to load it into the draft. Download
the current source from the Code panel. Drafts are retained while switching
panels in the editor and are held in memory until applied or discarded.

## Supported syntax

Use an `OPENQASM 3.0;` header, optional `include "stdgates.inc";`,
indexed `qubit[N] name;` and `bit[N] name;` declarations, and one
operation per line. Supported operations include x, y, z, h, s, sdg, t, tdg,
rx, ry, rz, cx, cz, swap, ccx, measurement assignments, and single-bit
conditional X/Z blocks. Rotation angles accept numeric literals and simple
expressions such as `pi/2`. Line comments are supported. Other syntax is
reported as an error. This is not a complete OpenQASM implementation.

The parser produces the existing engine circuit type. The editor converts it
to the visual model and uses the existing simulation adapter for results.
The C++ engine and WASM interface are unchanged.

## Verification and remaining work

From `frontend/` run `npm.cmd run typecheck`, `npm.cmd test` and
`npm.cmd run build`. Tests include parsing, source round trips, errors and
a Bell circuit run through the existing engine.

Python remains generated Qiskit-style source. Pyodide, the QUARKS Python SDK,
accounts, cloud projects, sharing, and community features are not implemented.
The existing application still permits local simulation without login and
automatically previews visual edits. The requested mandatory authentication
requirement is therefore unmet. Existing learning presets and the
Bernstein–Vazirani generator remain available.
