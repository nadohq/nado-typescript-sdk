<!-- One change per PR. Soft cap: ≤1000 changed lines and ≤30 files (excluding
bun.lock and generated docs). Timeout bumps, dependency updates and refactors
the change does not need go in their own PR. When a PR can't be smaller, say
why in Scope. -->

## Summary

<!-- What this PR does and why, in a few sentences. Link the backend PR, API doc or issue it implements. -->

## Scope

<!-- What lands here vs. what is explicitly out of scope. -->

## Consumer impact

<!-- "None", or: every removed/renamed/widened export, changed default or changed request, and what
nado-web-monorepo and nado-mobile must do when they upgrade. -->

## Verification

<!-- List the commands YOU ran and their result, including which E2E suites ran against which chain env.
"Here is a test plan the reviewer could run" is not verification. Say so when something was not run. -->

## Author checklist

- [ ] **Size**: within the soft cap (≤1000 changed lines / ≤30 files), or Scope explains why this PR can't be smaller
- [ ] **No code without a consumer**: everything added is used by a client method, a needed export or a test
- [ ] **Reuse checked**: searched `packages/shared` and the nearest similar method on `main` before writing new
      helpers, types or mappers
- [ ] **Public surface**: new symbols are exported from the package `index.ts`; JSDoc on every export and property;
      package `README.md` updated
- [ ] **Breaking changes** are listed under Consumer impact, or there are none
- [ ] **Checks pass locally**: `bun run typecheck`, `bun run lint`, `bun run build`, `bun run test:unit`
- [ ] **E2E**: added or updated a sanity test for each new or changed client method, and ran the affected suite
      against the released API
- [ ] **Self-review done**: ran a local multi-model review panel (2–3 **top-tier** models, one designated
      decision-maker) following `docs/playbooks/review-pr/`, plus `@claude review`; resolved or rebutted every
      finding before requesting human review
