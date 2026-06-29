# P3 CLI Config Result

## Accepted

- Implemented hidden root global `--instance` option.
- Implemented argv normalization and rewrite in `src/argv.js`.
- Implemented config path override via `OLLAMA_CLI_CONFIG`.
- Implemented config storage in `src/config.js`.
- Implemented instance validation and resolution in `src/instances.js`.
- Implemented `config add`, `config list`/`ls`, and `config remove`/`rm`.
- `config add --interactive` uses Clack prompts; default command mode remains non-interactive.

## Verification

- Unit tests cover rewrite, unknown instance, unknown command, missing command, invalid alias, and reserved alias.
- Integration tests cover config add/list/remove and top-level help cleanliness.
