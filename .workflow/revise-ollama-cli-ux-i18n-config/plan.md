# Revise ollama-cli ux i18n config

## Goal

Revise `ollama-cli` behavior according to the new UX requirements: multilingual CLI help, option-based config add, interactive missing-argument guidance, URL test prompt flow, delete confirmation with `--force`, empty list table headers, and DESIGN.md general rules.

## Success Criteria

- Command/help text supports `zh-TW`, `en`, and `ja`.
- Language can be selected deterministically for tests and users.
- CLI config remains under `~/.ollama-cli`.
- `config add` uses `--name`, `--url`, and `--ignore-test`; positional `[name] [url]` and `-i` are removed.
- Missing create/update parameters enter interactive guidance.
- Without `--ignore-test`, `config add` tests the URL and interactive failures can return to URL entry.
- Delete commands require confirmation unless `--force` is set.
- Empty list/table output shows header only; `--no-header` suppresses header.
- DESIGN.md records new general rules not already covered.
- Automated tests pass.

## Current Context

- First-version CLI exists with Commander, Clack, config, `ls`, `ps`, tests.
- Existing workflow `.workflow/implement-ollama-cli-from-design` is complete.
- Current worktree has uncommitted first-version implementation files.

## Constraints

- Do not publish or mutate external systems.
- Do not delete user config during tests.
- Keep changes scoped to CLI UX and design updates.

## Risks

- Interactive flows are harder to test through spawned processes; test pure functions where practical.
- URL tests need mock HTTP servers, not live Ollama.
- Multilingual help must not break Commander parsing.

## Approval Required

- No external install is expected.
- Escalation may be needed only to run Node/NPM commands outside the workspace.

## Work Packets

1. `P1-design`: Update DESIGN.md with missing general rules.
2. `P2-i18n`: Add locale dictionary and localized Commander text.
3. `P3-config-ux`: Revise config add/remove behavior and URL testing.
4. `P4-list-output`: Revise table output and `--no-header`.
5. `P5-tests`: Update/add tests and run verification.

## Integration Policy

- Main agent owns all edits.
- Packet notes are recorded before final verification.
- New requirements from the user override first-version assumptions.

## Verification

- `npm test`
- CLI help smoke in all three locales
- workflow verifier

## Reusable Artifacts

- Keep this workflow as the recipe for future UX/i18n revisions.
