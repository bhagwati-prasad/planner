# 0027 MPL-2.0 is allowed for development dependencies, so axe-core can run the accessibility tests

Status: Accepted
Date: 2026-12-21

## Context and problem

Eng §16 approves axe-core as a development dependency, and eng §18 asks accessibility tests to find no serious violations, which task 0503 is the first to check with axe. The licence gate of eng §19 (`tools/ci/licence.js`) accepts only permissive licences for every package in `package-lock.json`, development packages included. axe-core is MPL-2.0, so adding it fails `npm run check`.

## Decision drivers

- Eng §1: Strata's own code is proprietary until licensing is revisited, and nothing it ships may put conditions on that code.
- Eng §16 and §18 already chose axe-core for accessibility checks.
- The gate should still catch a copyleft licence in anything Strata ships.

## Considered options

1. **Allow MPL-2.0 for development dependencies only.** The gate accepts it when the lockfile marks a package `dev`, and refuses it otherwise.
2. **Allow axe-core by name.** The gate accepts exactly that package as an exception.
3. **No axe.** The tests check roles, names and states themselves.

## Decision outcome

Chosen option: 1, decided by the human on 2026-12-21.

## Consequences

- Good: the accessibility tests run axe, as eng §16 and §18 intend.
- Good: a shipped MPL-2.0 package still fails the gate, with a message saying it is allowed only for development dependencies.
- Bad: another MPL-2.0 development dependency would pass the gate without its own decision. Eng §16's approved list still limits which development dependencies there are, and `tools/test/tooling.test.js` enforces that list.
- Follow-up tasks: 0503 adds `axe-core` 4.14.1, pinned, and a shared helper that runs it in the browser tests.

## Pros and cons of the options

### Option 1: MPL-2.0 for development dependencies

- Good, because MPL-2.0's conditions attach to its own files when they are distributed, and development dependencies are never distributed with Strata.
- Bad, because it widens the gate for a class of packages, not just one.

### Option 2: axe-core by name

- Good, because the exception is as narrow as it can be.
- Bad, because the gate then trusts a name, not what the lockfile says about how the package is used.

### Option 3: no axe

- Good, because nothing changes in the gate.
- Bad, because hand-written checks cover far less than axe's rules, and eng §16 and §18 already chose axe.
