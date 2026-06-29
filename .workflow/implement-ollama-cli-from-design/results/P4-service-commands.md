# P4 Service Commands Result

## Accepted

- Implemented `OllamaClient` in `src/ollama-client.js`.
- Implemented REST mapping:
  - `ls` -> `GET /api/tags`
  - `ps` -> `GET /api/ps`
- Implemented JSON output via `--json`.
- Implemented default table formatters for model list, running models, and configured instances.
- No source code shells out to the `ollama` binary.

## Verification

- Integration tests use a local mock HTTP server to assert endpoint mappings.
- `ls` and `ps` JSON output is parsed and checked in tests.
