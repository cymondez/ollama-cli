# P5-tests

Packet ID: P5-tests

Objective: Add automated tests for first-version minimum behavior.

Context: Tests must avoid real user config and live Ollama dependencies.

Files / sources:
- `test/`
- `src/`

Ownership: Test suite and fixtures.

Do:
- Use Node's built-in test runner.
- Use isolated temp config paths.
- Use local mock HTTP server for API mapping.

Do not:
- Require a live Ollama server.

Expected output: `npm test` validates design-critical behavior.

Verification: Passing test run.
