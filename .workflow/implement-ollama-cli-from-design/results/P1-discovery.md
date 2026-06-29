# P1 Discovery Result

## Accepted Requirements

- Package name: `@developers-homelab/ollama-cli`.
- Global executable: `ollama-cli`.
- Repository: `https://github.com/cymondez/ollama-cli`.
- Use `commander` for CLI commands, arguments, options, and help.
- Include `@clack/core` and `@clack/prompts` for interactive flows.
- Keep script-friendly commands non-interactive by default.
- Use `Commander + argv rewrite + hidden root global --instance option`.
- Never register config instance aliases as Commander commands.
- Config path defaults to `~/.ollama-cli/config.json`.
- Config supports `add`, `list`/`ls`, and `remove`/`rm`.
- Instance names must match `/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/`.
- Reserved instance names must be rejected.
- First-version service commands: `ls` -> `GET /api/tags`, `ps` -> `GET /api/ps`.
- `ls` and `ps` support `--json`.
- Tests must cover help, rewrite, config, error handling, and API endpoint mapping.

## Non-goals For This Run

- npm publish.
- `serve`, `launch`, `signin`, `signout`.
- default instance.
- shell completion.
- auth/token management.
- full `create` / blob upload.

## Verification Strategy

- Use Node's built-in test runner.
- Use temp config paths via environment override.
- Use mock HTTP server for Ollama API tests.
- Run workflow artifact verification at the end.
