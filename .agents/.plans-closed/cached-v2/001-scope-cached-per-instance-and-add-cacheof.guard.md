# Guard log — 001 scope-cached-per-instance-and-add-cacheof

## Checkpoint 1 — 2026-12-08 12:19 — PLAN AMENDED

`46a7288` · pre-flight for dispatch, no executor work yet

- Stale anchors: the plan told the executor to branch from `origin/main` and compared scope against `origin/main`, but the batch runs on `feat/cached-v2`, which already carries `389d768` (unrelated state refresh) and the plan commit.
- Action: plan amended before dispatch (revision note, `Planned at` re-stamped to `389d768`, scope checks re-anchored to the executor's working tree, git ownership moved to the reviewer).
- Dispatch note: the harness built the first executor worktree from `main`, not the batch branch. The executor stopped before editing anything. Re-dispatched into a reviewer-made worktree at `46a7288`.

## Checkpoint 2 — 2026-12-08 12:19 — PLAN AMENDED

`a1e1ef1` · final close-out; executor: Claude Opus, isolated worktree, diff applied to `feat/cached-v2` unchanged

- Gates reproduced on `a1e1ef1`: `pnpm test:only` 301/301 in 12 files, `pnpm check` exit 0, `pnpm build` exit 0, `trunk check` "No issues".
- Scope: `git diff --name-only 46a7288 a1e1ef1` lists only `src/cache.ts`, `src/index.ts`, `src/cache.decorator.test.ts`, `src/cache.cacheOf.test.ts`. `package.json` untouched. `MemoryCache` class body untouched (hunks are at the options type and after `fnv1aHash` only).
- Diff read in full: matches the plan's reference shape, including `keyFor` before `stateFor` and both `=== promise` identity checks (`src/cache.ts`, wrapper `.then` and `.finally`).
- Tests read: 59 assertions in `src/cache.cacheOf.test.ts`; the in-flight tests use a manually resolved promise and assert `has()` is false after the stale result resolves. Not gamed.
- Executor deviations, all sound: `_`-prefixed parameter names in type signatures to satisfy `eslint/no-unused-vars`; `TypeError` tests tightened to match the message because a missing `cacheOf` also throws `TypeError`.
- Plan defect: done criterion `grep -rn "eslint-disable" src/` cannot pass. Six matches exist at the baseline in `src/cache.core.test.ts` (3) and `src/cache.edge-cases.test.ts` (3), both out of scope; `git diff 46a7288 a1e1ef1 | grep -c "^+.*eslint-disable"` prints 0. The intent (add none) is met.
- Action: plan amended (criterion now checks the diff). Verdict on the work: PASS. Reported to operator.
