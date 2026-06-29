# Implement ollama-cli from design

## Goal

Implement the npm global CLI package `@developers-homelab/ollama-cli` according to `design/DESIGN.md`, `design/DESIGN.commander.md`, and `design/DESIGN.service.md`.

## Success Criteria

- Package metadata supports npm global installation and exposes the `ollama-cli` bin.
- CLI uses `commander` for command parsing, help, and options.
- CLI uses argv rewrite from `<instance> <command>` to `--instance <instance> <command>`.
- Root `--instance` option is hidden from help.
- Config commands support add, list/ls, remove/rm.
- Instance aliases are validated and reserved names are rejected.
- `ls` maps to `GET /api/tags`; `ps` maps to `GET /api/ps`.
- `--json` output is supported for `ls` and `ps`.
- Commands do not shell out to the `ollama` binary.
- `@clack/core` and `@clack/prompts` are included for interactive flows, while script-friendly commands remain non-interactive.
- Tests cover the first-version minimum cases from `DESIGN.md`.

## Current Context

- Repository currently contains design docs and README only.
- Implementation must be created from scratch.
- Network is restricted; dependency installation may require approval.
- The workflow is run by the main agent with local packet notes. No parallel subagents are used unless separately authorized.

## Constraints

- Preserve the design docs.
- Keep implementation focused on first-version scope.
- Use REST API calls, not the local `ollama` binary.
- Do not implement `serve`, `launch`, `signin`, or `signout`.
- Avoid broad or destructive git operations.

## Risks

- Installing npm dependencies requires network access.
- CLI tests should avoid touching the real home config; use test-specific config paths.
- Live Ollama server may not be available; service tests should use mocks or local HTTP fixtures.

## Approval Required

- Required before `npm install` or any other networked package fetch.
- Required before publishing or changing external systems. Publishing is out of scope for this run.

## Work Packets

1. `P1-discovery`: Extract implementation requirements from design docs and current repo.
2. `P2-scaffold`: Create package metadata, source layout, bin entry, and README basics.
3. `P3-cli-config`: Implement config storage, validation, Commander setup, argv rewrite, and config commands.
4. `P4-service-commands`: Implement Ollama REST client, `ls`, `ps`, output formatters, and error handling.
5. `P5-tests`: Add node test suite for CLI/config/rewrite/API mappings.
6. `P6-integration`: Install dependencies if approved, run tests/checks, fix integration issues, and produce final report.

## Integration Policy

- Main agent owns all edits in this run.
- Packet notes are written before integration checkpoints.
- If implementation conflicts with design details, the design docs are authoritative.
- Keep first-version scope narrow; advanced commands may be scaffolded only when low-risk and covered by design.

## Verification

- `npm test`
- `node --check` on executable and source files when useful
- CLI smoke checks for help/config behavior
- Workflow artifact validation using `verify_workflow.py`

## Reusable Artifacts

- Keep this workflow run as a future implementation recipe.
- Do not store secrets, real user config, or bulky logs.
