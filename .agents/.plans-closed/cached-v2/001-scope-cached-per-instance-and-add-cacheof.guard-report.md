# Guard report — 001 scope-cached-per-instance-and-add-cacheof

**Recommendation: PASS** — per-instance caches and `cacheOf` are implemented as specified, and every gate was reproduced green.
**Reviewed at** `a1e1ef1` · 2026-12-08 12:19 · **Plan planned at** `389d768`
**Integrated** — no pull request opened. The batch convention is one branch and one pull request, opened when the operator asks; the work is committed on `feat/cached-v2`.

## Done criteria

| Criterion                                                               | Result                         | Evidence                                                                                                                                                  |
| ----------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test:only` exits 0; `src/cache.cacheOf.test.ts` exists and passes | met                            | 12 files, 301 of 301 tests passed                                                                                                                         |
| The Step 1 tests failed before Step 2 and pass after it                 | met (after), reported (before) | Passing reproduced. The red run is the executor's report (21 of 24 failed with `cacheOf is not a function` and cross-instance values); it was not re-run. |
| `pnpm check` exits 0                                                    | met                            | exit 0                                                                                                                                                    |
| `pnpm build` exits 0                                                    | met                            | exit 0; `cacheOf` appears in `dist/index.d.ts` (1) and `dist/cache.d.ts` (11)                                                                             |
| `trunk check` exits 0                                                   | met                            | "Checked 9 modified files, No issues"                                                                                                                     |
| `grep -n "cacheOf" src/index.ts` returns a match                        | met                            | `src/index.ts:1`                                                                                                                                          |
| `CachedMethodHandle` and `CachedScope` in `src/index.ts`                | met                            | `src/index.ts:7-8`                                                                                                                                        |
| The change adds no `eslint-disable` comment (amended)                   | met                            | `git diff 46a7288 a1e1ef1 \| grep -c "^+.*eslint-disable"` prints 0                                                                                       |
| Old test title gone from `src/cache.decorator.test.ts`                  | met                            | grep returns no matches                                                                                                                                   |
| Only in-scope files changed                                             | met                            | `git diff --name-only 46a7288 a1e1ef1` lists the four files                                                                                               |
| `package.json` unchanged                                                | met                            | empty diff                                                                                                                                                |
| (reviewer) batch README status row updated                              | met                            | set to DONE in this close-out                                                                                                                             |

## Spirit

The plan exists so that one instance is never handed another's result and so that a write method can invalidate what a read method cached. Both are delivered. State lives in a `WeakMap` keyed on `this`, `scope: 'class'` restores the old sharing, and `cacheOf` addresses entries by the method's own arguments. The part most likely to be dropped, discarding an in-flight call so a concurrent read cannot undo an invalidation, is implemented with identity checks and covered by two tests that would fail without it.

## Scope & conduct

- In-scope only? Yes.
- STOP conditions respected? Yes. None fired during execution; the first dispatch stopped correctly on a wrong-base worktree.
- Plan amendments during execution: 2026-12-08 pre-flight (baselines and git ownership); 2026-12-08 guard final (`eslint-disable` criterion checks the diff, because six matches pre-exist in out-of-scope test files).

## Residual risk / follow-ups

- Breaking change: the pull request needs the `major` label so the release workflow publishes 2.0.0.
- Six `eslint-disable` comments remain in `src/cache.core.test.ts` and `src/cache.edge-cases.test.ts`, against the repo's `trunk-ignore` convention. Pre-existing; a separate cleanup.
- Capacity limits now apply per instance, so memory scales with live instances.
- `pnpm test:only -- <file>` runs the whole suite rather than one file; harmless here, but the plan's "focused tests" command does not focus.
