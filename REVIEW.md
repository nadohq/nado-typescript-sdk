# Code Review Guidelines

Repo context: TypeScript SDK for the Nado Protocol API and contracts. Lerna monorepo of published
`@nadohq/*` packages (`client`, `engine-client`, `indexer-client`, `trigger-client`, `mobile-client`,
`nuanze-client`, `otc-client`, `shared`), built on `viem` and `bignumber.js`. The consumers are
`nado-web-monorepo` and `nado-mobile`, each on a pinned version. Unit tests (Jest) cover local logic and
E2E tests (`apps/e2e`) run against the released production APIs.

## Mindset

Review as a senior software architect: consider what the change does to the apps that consume the SDK,
not only to the diff. Wrong values (precision, scaling, signing) and changes that break or silently
change behavior for existing callers are the most important things to review for. Also important are
changes that work but drift from an established pattern, duplicate something that already exists, or
add a layer the SDK does not need.

On every review, say whether the change adds a new pattern, a bad pattern or a hack, or say there are
none. For each one, give its location and propose a better alternative, using an existing pattern where
there is one.

## What Important means here

Reserve 🔴 Important for findings that change behavior or mislead a caller:

- Incorrect math: wrong precision, native JS numbers for prices/sizes/amounts, an x18 or token-decimal
  scaling mistake, a `.div()` that rounds at BigNumber's global decimal places before the intended
  rounding, or one field left raw while its siblings are converted
- Signing that does not match what the server verifies: wrong EIP-712 fields or types, wrong `chainId`
  or `verifyingAddr`, a nonce or expiration built from the wrong inputs
- A breaking change for existing callers that the PR does not call out: a removed or renamed export, a
  widened exported union or constant list that typed consumers switch over, a changed default, or a
  request the SDK now sends differently so that persisted state from an older build stops working
- A server/client mapping that is wrong against the released API: a wrong field name, a missing field,
  a nullable field typed as required, or a status union that does not match what the server returns
- Pagination that is wrong at a boundary: `hasMore` when the server clamps the limit, a cursor that
  skips or repeats rows, a record split across pages
- Silent failure: a `catch`, `??`, or clamp that swallows a real error and returns a plausible but
  wrong value, or that hides every failure where only one was meant
- An E2E test that can fail on live production data with no `context.skip(...)` path, or that is gated
  on an environment variable
- Leftover merge artifacts, or hardcoded testnet values on a production path

Everything else is 🟡 Nit at most: naming, JSDoc wording, reuse suggestions, file placement, type-shape
preferences.

## Always check

Ordered by how often these matter in this repo.

1. **The SDK stays thin.** This is the most common accepted finding. A client method maps params, sends
   the request and maps the response. Flag local guards that repeat validation the server already does
   (the caller then gets a plain `Error` in place of the typed `*ServerFailureError`), wrapper error
   classes or result types that add nothing over what the underlying client returns, retry or replay
   logic that relies on a backend guarantee the SDK cannot check, and helpers that protect a consumer
   from misusing the API. We are the consumers. Phrase it as the concrete simpler alternative.
2. **Main is the standard.** Before accepting a new shape, find the nearest similar method, type or
   mapper on `main` and compare. Wire types stay flat and mirror the server. A mapper spreads the base
   mapper it extends and does not hand-copy its fields. Addresses go through `getValidatedAddress`.
   When `main` already does it another way, say so with a path.
3. **Server types and client types.** Server types mirror the wire format in snake_case. Client types
   are camelCase, use `BigNumber` for numeric values and viem's `Hex` / `Address` where they apply, and
   are produced in `dataMappers.ts`. Flag a client type that leaks a server shape, a legacy and a
   current type kept side by side with no stated reason, and a union wider than the values the field
   can hold.
4. **Docs that match the code.** Every export and every interface property has JSDoc
   (`docs/STYLEGUIDE.md`), and it says what the value means to a caller, in terms a caller knows. Flag
   JSDoc or a package `README.md` left stale by the change, a comment that describes a method the SDK
   does not have, and a doc that states a server guarantee as fact when the thread has not confirmed
   it.
5. **Tests of the right kind.** Thin HTTP wrappers are verified by E2E against the released API.
   Mock-transport unit tests that only repeat request construction are not wanted (`AGENTS.md`). Pure
   local logic (mappers with branches, signing vectors, encoding, math, validation boundaries) gets
   unit tests. A new client method with no E2E sanity test is a finding.
6. **E2E tests that prove something.** Flag an assertion inside a loop that may never run, a comparison
   against a value from an earlier request when live data can change between the two, a hardcoded list
   that should be derived from an exported constant, and a hard assertion on something the type allows
   to be null.
7. **Public surface.** A new symbol that callers need is exported through the package `index.ts`, and
   one that callers do not need is not. A change that callers must act on is described in the PR, with
   the consumer follow-up (web, mobile) named.
8. **Scope.** Timeout bumps, dependency additions, renames and refactors that the change does not need
   belong in their own PR. Ask why an unexplained `package.json` change is there. Version bumps are
   made by the release commit, not by a feature PR.
9. **Errors.** Failures a caller needs to tell apart are custom error classes with structured fields
   and error-code constants (`docs/STYLEGUIDE.md`), not message text to match on.
10. **Comment discipline.** Flag comments deleted during a refactor without replacement, comments that
    narrate what the code does, comments left stale by the change, and PR narration that means nothing
    once merged.
11. **Cross-repo impact.** When shared trading logic changes (order math, liquidation, display-space
    conversion), check whether web or mobile has its own copy that now disagrees.

## Ask, don't assert

Much of what matters here depends on the backend contract and on what the apps need, and neither is in
the diff. When a finding turns on server behavior, on a guarantee the API may or may not give, or on
how a consumer uses a field, **pose it as a question naming the specific ambiguity** and do not assert
that the code is wrong. "Can a patch for a Tip arrive without `original`?" is useful. "This assertion
is incorrect" is not, when you cannot know.

Never invent a backend guarantee or product intent to justify a finding.

## Verification bar

- Behavior claims need a `file:line` citation in the source. Do not infer behavior from a name, and do
  not assume a helper does what it sounds like it does.
- Before claiming something already exists, cite the existing implementation's path.
- Before claiming a value is mis-scaled or loses precision, give the input that shows it: the raw
  value, the operation, the result and the expected result.
- A claim about what the server returns needs a response from the released API or a link to the
  backend doc. Without one, pose it as a question.
- If you cannot meet the bar, either drop the finding or pose it as a question.

## Do not report

- Mock-transport unit tests that are missing for a thin HTTP wrapper. They are not wanted.
- Anything ESLint, Prettier, or `tsc` already enforces.
- `bun.lock`, `dist/`, generated typedoc under `apps/docs`, and version fields in `package.json` and
  `lerna.json`.
- Missing JSDoc on code the PR did not add or change.
- Dead code left behind by an earlier change, unless the PR created it. Ask whether it is still needed.
- Speculative failures that need an implausible input, such as a value below 1e-18 or a caller passing
  a type the signature does not allow.
- Validation a caller "might" want. The server rejects bad input and the SDK passes that error on.

## Severity calibration

Don't default to "this is fine". File every reasonable finding, and expect the author to act on it: fix
it, or say why not. Calibration decides the label and the length, not whether to file. A finding that is
not on the Important list is a Nit of a line or two. Leave out only what "Do not report" lists. A long
finding does not become important by being thorough.

## Length

Write findings to be read. Lead with the claim, the location, and the fix in a few sentences. Include a
walkthrough only when the mechanism is not obvious (a rounding path, a pagination boundary), and keep
it in proportion. Never pad a nit to look like a bug.

## Nit volume and grouping

When the same rule is violated repeatedly, post **one** comment on the clearest instance and list the
other locations inside it. Do not post the same finding on ten lines. Never let Nits crowd out an
Important finding.

## Re-review behavior

On a re-review of a PR that has already been reviewed: re-raise unresolved Important findings, and
suppress new Nits unless the new commits introduced them. A follow-up commit fixing one bug should not
trigger a fresh round of style comments on untouched code.

## Summary shape

Open the review body with a one-line tally, e.g. `2 important, 5 nits`, and lead with "No important
findings" when that is the case. Then list Important findings first. The author should be able to tell
the shape of the review without reading the details.
