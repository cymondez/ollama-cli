# Orchestration: Revise ollama-cli ux i18n config

## Execution Rules

- Keep the original objective intact.
- Ask for approval before risky, expensive, external, or destructive actions.
- Keep immediate blocking work local.
- Delegate only bounded, disjoint, materially useful packets.
- Integrate packet results before final verification.

## Branching Rules

- If interactive subprocess testing becomes brittle, unit test the prompt coordinator with injected prompt adapters.
- If locale is unknown, fall back to English.
- If URL test fails in non-interactive mode, fail fast with a clear error.
- If URL test fails in interactive mode, ask whether to return to URL input.

## Packet Prompts

### P1-design
Update `design/DESIGN.md` with general rules for i18n, config storage, interactive missing parameters, destructive confirmations, empty table output, and config add syntax.

### P2-i18n
Add localized strings for English, Traditional Chinese, and Japanese. Wire them into Commander descriptions, arguments, options, help after-text, and user-facing command output where practical.

### P3-config-ux
Replace `config add [name] [url] -i` with `config add --name [name] --url [url] --ignore-test`. Add interactive prompt flow for missing values and URL test confirmation. Add `config remove|rm --name [name] --force` with confirmation when not forced.

### P4-list-output
Make empty lists output only table headers. Add `--no-header` to list-like commands.

### P5-tests
Update tests for new syntax, i18n, delete force/confirmation, URL test behavior, and empty table output. Run verification.

## Completion Audit

- DESIGN.md updated.
- Code and tests aligned.
- Test suite passes.
- Workflow artifact passes verification.
