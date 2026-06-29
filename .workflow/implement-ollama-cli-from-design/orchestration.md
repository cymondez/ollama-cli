# Orchestration: Implement ollama-cli from design

## Execution Rules

- Keep the original objective intact.
- Ask for approval before risky, expensive, external, or destructive actions.
- Keep immediate blocking work local.
- Delegate only bounded, disjoint, materially useful packets.
- Integrate packet results before final verification.

## Branching Rules

- If dependency installation is unavailable, complete source and tests, then report install/test limitation clearly.
- If live Ollama is unavailable, verify API mappings with a local mock HTTP server.
- If a command is outside first-version scope, document the omission instead of expanding scope.
- If tests expose a design ambiguity, prefer the stricter requirement from `DESIGN.commander.md`.

## Packet Prompts

### P1-discovery

Objective: Summarize design-derived requirements and repo starting state.
Files: `design/DESIGN.md`, `design/DESIGN.commander.md`, `design/DESIGN.service.md`, `README.md`.
Expected output: Requirement checklist in `results/P1-discovery.md`.

### P2-scaffold

Objective: Create npm package structure for global CLI.
Files: `package.json`, `src/`, `bin/`, `README.md`.
Expected output: Package metadata, bin entry, ESM source layout, and updated README basics.

### P3-cli-config

Objective: Implement Commander, hidden global `--instance`, argv rewrite, config commands, config storage, and alias validation.
Files: `src/cli.js`, `src/config.js`, `src/instances.js`, `src/constants.js`.
Expected output: Non-network CLI config behavior.

### P4-service-commands

Objective: Implement REST API client and first-version `ls`/`ps` commands.
Files: `src/ollama-client.js`, `src/formatters.js`, `src/cli.js`.
Expected output: `ls` calls `/api/tags`, `ps` calls `/api/ps`, both support `--json`.

### P5-tests

Objective: Add tests matching `DESIGN.md` minimum test set.
Files: `test/`.
Expected output: Node test suite using isolated config paths and mock HTTP server.

### P6-integration

Objective: Run dependency install if approved, tests, smoke checks, workflow verification, and final report.
Files: `.workflow/implement-ollama-cli-from-design/results/`, `final-report.md`.
Expected output: Verification evidence and remaining risks.

## Completion Audit

- All success criteria checked.
- Tests either passed or skipped with explicit reason.
- Workflow artifact verified.
- Goal status updated only after implementation is genuinely complete.
