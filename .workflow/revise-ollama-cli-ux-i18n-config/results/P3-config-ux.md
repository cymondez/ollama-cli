# P3 Config UX Result

## Accepted

- Replaced positional `config add [name] [url]` with `config add --name <name> --url <url> [--ignore-test]`.
- Removed `-i` / `--interactive` design.
- Missing `name` or `url` enters interactive guidance automatically.
- Without `--ignore-test`, add flow asks whether to test URL connectivity.
- Failed URL test can return to URL input and repeat validation.
- `config remove|rm` uses `--name <name>` and requires confirmation unless `--force` is provided.

## Verification

- Tests cover add with options, missing-argument prompt flow, failed URL retry flow, and remove confirmation.
