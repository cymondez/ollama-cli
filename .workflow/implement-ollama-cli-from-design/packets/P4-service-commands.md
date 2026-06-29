# P4-service-commands

Packet ID: P4-service-commands

Objective: Implement Ollama REST client and first-version service commands.

Context: First version requires `ls` and `ps`; REST API must be used instead of shelling out.

Files / sources:
- `src/ollama-client.js`
- `src/formatters.js`
- `src/cli.js`

Ownership: REST client and command output.

Do:
- Map `ls` to `GET /api/tags`.
- Map `ps` to `GET /api/ps`.
- Support `--json`.
- Provide readable table output for default mode.

Do not:
- Call the `ollama` binary.

Expected output: Functional `ls` and `ps` commands.

Verification: Mock HTTP tests assert endpoint mappings.
