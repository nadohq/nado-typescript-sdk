---
name: review-pr
description: Self-review the current branch's diff against this repo's conventions before requesting human review. Trigger on "self-review", "review my branch", "review this PR", "pre-review check", or as the checklist for a multi-model review panel.
metadata:
  audience: sdk-eng
---

# Review PR

Runs a structured review of a branch diff so human review verifies instead of
discovers. Used two ways: an author's agent self-reviews before requesting
human review, and each model in a multi-model review panel follows this same
checklist so findings are comparable.

[REVIEW.md](../../../REVIEW.md) says what counts as Important, what to ask
instead of assert, and what not to report. This playbook is the order of work.

## Scope the diff

Review `git diff <base>...HEAD` (default base: `main`). Ignore `bun.lock`,
`dist/`, generated typedoc under `apps/docs`, and version fields in
`package.json` / `lerna.json`.

## 1. Mechanical checks first

Run and report, in order:

```bash
bun run typecheck
```

```bash
bun run lint
```

```bash
bun run build
```

```bash
bun run test:unit
```

```bash
bun run depcruise:all
```

Then the E2E suite of each package the diff touches, e.g. `bun run test:e2e:mobile`
for `packages/mobile-client` (the list is in `AGENTS.md`). A change to
`packages/shared` or `packages/client` runs `bun run test:e2e`. E2E needs
`PRIVATE_KEY` in `apps/e2e/.env`. Without it, report E2E as not run. Do not
report it as passed.

`bun run lint` fixes files in place. On another person's PR, run
`bunx eslint './**/*.{ts,tsx}'` and `bunx prettier --check './**/*.{ts,tsx}'`
instead, because that review must not edit.

Any failure is a blocking finding. Do not proceed to judgment calls while
mechanical checks fail.

## 2. Public surface and consumers

- List every export the branch adds, removes, renames or changes the type of
  (`git diff <base>...HEAD -- 'packages/*/src/index.ts' 'packages/*/src/types'`
  is a start). For each one: is it reachable from the package `index.ts`, and
  does a caller need it?
- A removed, renamed or widened export, a changed default, or a request that
  is now sent differently is a breaking change for `nado-web-monorepo` and
  `nado-mobile`. It is a blocking finding unless the PR description names the
  change and the consumer follow-up.
- Everything added must be used: by a client method, by an export a consumer
  needs, or by a test. Flag speculative types, helpers with no caller, and
  error codes or constants for endpoints the SDK does not call.

## 3. Reuse scan

For each new helper, type or mapper, search `packages/shared/src` and the
sibling files of the package for an existing equivalent, and find the nearest
similar method on `main`. A parallel implementation is a blocking finding
unless the PR description names what exists and the gap that ruled it out.

## 4. Convention pass

Check the diff against `AGENTS.md` and `docs/STYLEGUIDE.md`, especially:

- **Thin clients**: map params, send, map the response. No local validation
  the server already does, no wrapper result or error types that add nothing.
- **Types**: server types mirror the wire in snake_case; client types are
  camelCase with `BigNumber`, `Hex` and `Address`; mapping lives in
  `dataMappers.ts`. No `any`.
- **Numbers**: `BigNumber` via `toBigNumber()` for every price, size and
  amount; decimal scaling through `addDecimals` / `removeDecimals`; no
  division that rounds before the intended rounding.
- **Errors**: custom error classes with structured fields and `*_ERROR_CODES`
  constants for failures a caller must tell apart.
- **JSDoc**: every export and every interface property, saying what the value
  means to a caller. The package `README.md` is updated when a method is added
  or its behavior changes.
- **Tests**: E2E against the released API for client methods, with a
  `context.skip(...)` path for live-data conditions and no environment gates.
  Unit tests for pure local logic. No mock-transport tests for thin wrappers.
- **Comments**: no narration of what code does; no diff-explaining comments.

Cite the specific rule with each finding so it can be resolved or rebutted
against the rule, not re-argued.

## 5. Size and structure

Report changed lines and files (excluding the lockfile, `dist/` and generated
docs) against the soft cap of 1000 lines / 30 files. Over the cap is not
blocking, but suggest concrete split points if the PR divides cleanly. Changes
the feature does not need (timeout bumps, dependency updates, renames) are
split points by default.

## Output

"Blocking" here means the author fixes it before requesting human review. A
self-review holds the author's own branch to every convention, so it is
stricter than `REVIEW.md`, where a reviewer of someone else's PR keeps reuse
and style findings as Nits.

Group findings as:

1. **Blocking**: failed checks, undeclared breaking changes, convention
   violations, dead code, bugs with a concrete failing input.
2. **Questions**: places where the backend contract or the intent is unclear;
   phrase as questions.
3. **Nits**: non-blocking polish, clearly marked.

Each finding carries `file:line`, the claim in one sentence, and the rule or
failing input behind it. When run as a panel member, output only findings. The
designated decision-maker merges panels, dedupes, opens the code for each
finding, and marks it accept/reject with a reason. The author resolves or
rebuts every accepted finding before requesting human review.
