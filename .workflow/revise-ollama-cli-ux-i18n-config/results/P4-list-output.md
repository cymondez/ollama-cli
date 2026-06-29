# P4 List Output Result

## Accepted

- Empty list output now renders only table headers.
- `--no-header` suppresses table headers.
- Applies to `config ls`, model `ls`, and `ps` formatters.

## Verification

- Tests cover empty config list with header and `--no-header`.
- Tests cover empty model list with header and `--no-header`.
