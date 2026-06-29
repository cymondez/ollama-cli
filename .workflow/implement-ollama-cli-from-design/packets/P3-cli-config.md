# P3-cli-config

Packet ID: P3-cli-config

Objective: Implement config, instance validation, Commander setup, and argv rewrite.

Context: Must follow `DESIGN.commander.md`.

Files / sources:
- `src/cli.js`
- `src/config.js`
- `src/instances.js`
- `src/constants.js`

Ownership: CLI parsing and config behavior.

Do:
- Define hidden root global `--instance`.
- Implement `<instance> <command>` rewrite.
- Implement config add/list/remove with aliases.
- Use `command.optsWithGlobals()` for instance lookup.

Do not:
- Register instance aliases as Commander commands.

Expected output: CLI config commands and parse behavior.

Verification: Help/rewrite/config tests.
