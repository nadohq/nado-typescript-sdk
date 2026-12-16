# Agent Instructions for Nado SDK

This file provides guidance to LLMs when working with code in this repository.

## Repository Overview

The Nado TypeScript SDK is a monorepo containing utilities for interacting with the Nado Protocol API and contracts. The
project uses Lerna for workspace management and provides a comprehensive SDK for trading on Nado.

## Playbooks

Common-task playbooks live under `docs/playbooks/<name>/SKILL.md` and are
auto-discovered as skills by Claude Code and OpenCode via the `.opencode/skills`
and `.claude/skills` symlinks, so there is no need to load them manually.
Browse `docs/playbooks/` for the full list.

## Core Principles

- **Follow existing patterns.** Find the nearest similar method, type or mapper on `main` and match its structure.
- **Minimal impact.** Touch only what is necessary. Timeout bumps, dependency updates and refactors the change does
  not need go in their own PR.
- **Keep the SDK thin.** A client method maps params, sends the request and maps the response. Don't add local
  validation the server already does, or wrapper types and error classes that add nothing over the underlying client.
- **No code without a consumer.** Every type, helper, constant and error code added in a change must be used by that
  same change: by a client method, by an export a consumer needs, or by a test. No "we'll need it later".
- **Reuse before writing new.** Before adding a helper or type, search `packages/shared/src` and the sibling files of
  the package for an existing one.
- **Don't break callers silently.** `nado-web-monorepo` and `nado-mobile` consume these packages. A removed, renamed
  or widened export, a changed default, or a request that is sent differently is called out in the PR description.
- **Stay on task.** When editing a doc comment, touch only the sentence(s) your change affects. Don't add JSDoc or
  comments to code you didn't write or change.

## Key Commands

### Development

- `bun run build` - Build all packages in the monorepo using Lerna
- `bun run clean` - Clean all packages
- `bun run dev` - Run development mode for all packages
- `bun run test:unit` - Run Jest unit tests (packages only)
- `bun run test:e2e` - Build and run all E2E tests (node:test in apps/e2e)
- `bun run lint` - Run ESLint with auto-fix and Prettier formatting
- `bun run typecheck` - Run TypeScript type checking for all packages
- `bun run gen-typedoc` - Generate TypeDoc documentation for all packages

### Testing

- **Unit tests (Jest)**: `bun run test:unit`
- **E2E tests (node:test in apps/e2e)** — each command runs `bun run build` first:
  - `bun run test:e2e` - Run all E2E tests
  - `bun run test:e2e:client` - Client E2E tests
  - `bun run test:e2e:engine` - Engine-client E2E tests
  - `bun run test:e2e:indexer` - Indexer-client E2E tests
  - `bun run test:e2e:nuanze` - Nuanze-client E2E tests
  - `bun run test:e2e:trigger` - Trigger-client E2E tests
  - `bun run test:e2e:mobile` - Mobile-client E2E tests
  - `bun run test:e2e:otc` - OTC-client E2E tests
- Without building first (if already built): `bun --cwd apps/e2e e2e` and `e2e:client`, `e2e:engine`, `e2e:indexer`, `e2e:nuanze`, `e2e:trigger`, `e2e:mobile`, `e2e:otc`
- **E2E tests always run against the released production APIs.** Never gate tests on environment variables
 (no `skip:` tied to `process.env`, no base-URL overrides such as `NUANZE_E2E_URL`, no "until deployed"
 placeholders). Features land in the API first, then in the SDK; only data-dependent `context.skip(...)` is
 acceptable.
- **Prefer E2E for thin HTTP client wrappers.** For now, do not add mock-transport unit tests that only
  repeat request construction, trivial response mapping, or shared error passthrough. Verify these contracts
  against the released APIs instead.
- **Use unit tests for independent local logic**, such as signing vectors, encoding, mathematical
  calculations, and validation boundaries. Continue running the existing unit suite during verification.

### Package Management

- `bun run publish-all` - Clean, build, and publish all packages via Lerna
- `bun run depcruise:all` - Analyze package dependencies and detect circular dependencies

### Individual Package Scripts

Each package in `packages/` has these common scripts:

- `bun run build` - Build the specific package
- `bun run clean` - Clean build artifacts
- `bun run dev` - Watch mode for development
- `bun run lint` - Check linting rules only
- `bun run lint:fix` - Fix linting issues automatically
- `bun run typecheck` - Type check without emitting files

## Architecture

### Monorepo Structure

The project follows a monorepo pattern with these core packages:

1. **`@nadohq/client`** - Main entry point that composes all other packages into a unified `NadoClient`
2. **`@nadohq/engine-client`** - Handles off-chain matching engine communication
3. **`@nadohq/indexer-client`** - Provides indexer queries for historical data
4. **`@nadohq/trigger-client`** - Manages trigger service for stop orders
5. **`@nadohq/mobile-client`** - Client for the mobile service API (usernames, profiles, private mode, push notification devices & preferences)
6. **`@nadohq/nuanze-client`** - Read-only client for the public Nuanze analytics API
7. **`@nadohq/otc-client`** - HTTP client for the OTC service (execute a signed order, read its status, build RFQ quote subscriptions)
8. **`@nadohq/shared`** - Contract utilities, ABIs, and on-chain interactions. Also includes common utilities, such as
   bignumber.js for mathematical operations.

### Client Architecture

- `NadoClient` is the main class that orchestrates all API interactions
- Uses `viem` for Ethereum wallet/provider functionality
- Supports both chain signers and linked signers for trading
- Modular API design with separate classes for Market, Spot, Perp, Subaccount, and WebSocket operations

### Key Patterns

- All packages use TypeScript with strict type checking
- Use bignumber.js for precise decimal calculations (the SDK exports `BigNumber`/`toBigNumber`/`BigNumberish`)
- EIP-712 signing for off-chain order execution
- Comprehensive type definitions for all API responses
- Consistent error handling with custom error classes
- Viem as the primary Ethereum library dependency

## Test and Verification Sequence

After making edits, **ALWAYS** run the following verification sequence:

1. **Type Check**
    - Run `bun run typecheck` to verify all TypeScript types are correct across all packages
2. **Lint Check**
    - Run `bun run lint` to run ESLint with auto-fix and Prettier formatting
3. **Build**
    - Run `bun run build` to build all packages before running any tests
4. **Tests**
    - Run `bun run test:unit` for Jest unit tests; run `bun run test:e2e` for E2E tests (builds first)

### Requirements

- **All commands must pass** before considering a task complete
- **Fix errors immediately** - If any command fails, address issues and re-run the full sequence
- **Build before adding E2E tests** - Always run `bun run build` before E2E testing to ensure packages are properly built
- **Add basic sanity E2E tests** - Never skip writing E2E tests for new features, client APIs, or user flows
- **Report what you ran** - Say which commands and which E2E suites ran and what they returned. If E2E could not run
  (no `PRIVATE_KEY` in `apps/e2e/.env`), say "not run". A test plan someone else could run is not verification

PR CI runs `bun run build`, `bun run typecheck`, `bun run test:unit`, the Node compatibility test
(`bun --cwd apps/node-compat-test test`) and the full E2E suite against `inkTestnet`. It also fails when
`bun install --frozen-lockfile` leaves the workspace dirty, so commit `bun.lock` changes made by `bun install`.

## Pull Requests and Review

- Open the PR as a draft and fill in `.github/pull_request_template.md`, including **Consumer impact**: every breaking change and what web and
  mobile must do when they upgrade
- One change per PR, with a soft cap of 1000 changed lines / 30 files. Version bumps are made by the release commit
  (`bun run publish-all`), not by a feature PR
- Before requesting human review, self-review the branch with the `review-pr` playbook
  (`docs/playbooks/review-pr/SKILL.md`) and resolve or rebut every finding
- [REVIEW.md](./REVIEW.md) is the review standard: what counts as Important, what to ask and not assert, and what
  not to report. Follow it when reviewing someone else's PR too

### Before marking Ready for review

The checklist is not part of the PR body, because it drifts while a PR is in draft. Go through it once, when the
PR moves from Draft to Ready for review, and post one comment saying it's done and which items don't apply.

- **Size**: within the soft cap, or Scope says why this PR can't be smaller
- **No code without a consumer**: everything added is used by a client method, a needed export or a test
- **Reuse checked**: searched `packages/shared` and the nearest similar method on `main` before writing new helpers,
  types or mappers
- **Public surface**: new symbols are exported from the package `index.ts`, with JSDoc on every export and property,
  and the package `README.md` is updated
- **Breaking changes** are listed under Consumer impact, or there are none
- **Checks pass**: `bun run typecheck`, `bun run lint`, `bun run build`, `bun run test:unit`
- **E2E**: a sanity test covers each new or changed client method, and the affected suite ran against the released API
- **Self-review done**: ran the `review-pr` playbook and resolved or rebutted every finding
- **No unresolved Copilot comments**: each one is fixed or answered, and its thread is resolved
- **Description is current**: Summary, Scope, Consumer impact and Verification match the final diff

## Writing Voice

This covers everything an agent writes for a person to read: review comments, PR descriptions, commit
messages, code comments and chat replies. Write the way a teammate writes in a review thread.

- Put the point in the first sentence. Leave out praise, a recap of what the code does, and closing
  summaries or offers of more help
- Keep it as short as the point allows. A review comment is usually one to three sentences. A reply that
  needs no explanation is one line ("Done.", "Renamed.", "Bumped the SDK.")
- Ask when you are not sure, and say it plainly when you are. One "I think" where there is real doubt, not
  a hedge on every sentence
- Name the thing: the file, the symbol, the existing example to follow. Give the fix when you have one
- Use the words a new teammate would already know. If a comment needs a term the codebase doesn't use,
  explain it or pick another word
- Use "I" and "we" and contractions as a person would
- Punctuate with commas, periods and parentheses. No em dashes or en dashes, no emoji, no arrows between
  clauses
- Write plain sentences. No headers, bold labels or bullet lists inside a single comment, and backticks
  only for identifiers and paths. Start a non-blocking comment with `nit:` and a must-fix one with
  `Blocking:`
- Skip filler words such as "leverage", "robust", "seamless", "comprehensive", "crucial" and "ensure"

Comments in this voice:

> nit: `Hex` is already imported here, use it for `txHash` to match the other tx-hash fields.

> Why does `getFeedItem` need its own guard? The server already rejects that combination with 6310, and
> the caller gets a `MobileServerFailureError` it can match on.

> Blocking: this hand-copies the fields `mapMobileSocialFeedItemMetadata` already maps. Can it spread
> that mapper and set the three new fields?

The same blocking comment in the voice to avoid:

> **Blocking — duplicated mapping logic.** This mapper hand-rolls what `mapMobileSocialFeedItemMetadata`
> already provides — the base item fields. Consider consolidating to ensure consistency across the
> codebase.

## TypeScript SDK Style Guide

For detailed coding standards and conventions, see [Style Guide](./docs/STYLEGUIDE.md).

### Key areas covered in the style guide:

- JSDoc documentation standards
- TypeScript conventions and type safety
- Client class patterns and architecture
- Error handling and custom exceptions
- Naming conventions and file structure
- Constants and configuration management
- Utility function patterns and validation

