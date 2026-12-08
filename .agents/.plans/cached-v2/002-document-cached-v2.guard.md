# Guard log — 002 document-cached-v2

## Checkpoint 1 — 2026-12-08 12:19 — PLAN AMENDED

`46a7288` · pre-flight for dispatch, no executor work yet

- Stale anchors: same as plan 001. Scope checks compared against `origin/main`, which would have listed the batch branch's unrelated commits.
- Action: plan amended before dispatch (revision note, `Planned at` re-stamped to `389d768`, scope checks re-anchored to the working tree, git ownership moved to the reviewer).
- Dispatch note: first executor worktree was built from `main` by the harness; the executor stopped untouched. Re-dispatched into a reviewer-made worktree at `46a7288`.

## Checkpoint 2 — 2026-12-08 12:19 — PLAN AMENDED

`798c967` · final close-out; executor: Claude Opus, isolated worktree, diff applied to `feat/cached-v2` unchanged

- Executor stopped at Step 6: `pnpm --filter docs exec vite build` failed on the missing git-ignored `docs/src/lib/github-stats.json`, and `pnpm --filter docs check` failed because the root library was not built. Both are environment gaps in a fresh worktree, and the plan's STOP condition covers them. STOP respected, not improvised past.
- Gates reproduced on `798c967` in the main checkout (root `pnpm build` done, stats file present): `pnpm --filter docs check` 0 errors in 897 files; `pnpm --filter docs exec vite build` exit 0; `trunk check` "No issues".
- Build outputs: `docs/static/docs/migrating-to-v2.md` exists; `docs/static/llms-full.txt` has 34 `cacheOf` matches; `git status --short` shows no generated file.
- Scope: `git diff --name-only a1e1ef1 798c967` lists the 13 in-scope files only; nothing under `src/`, no `package.json`. `compare-data.ts`, `+page.svelte` and `docsNav.ts` changed only the lines the plan named. README ecosystem block untouched.
- Diff read in full against the plan's contract section: every statement about scope, `cacheOf`, in-flight calls and migration is inside the contract. `cacheOf<User>(this, 'user')` in the by-name sample is right: `T` is the cached value type in plan 001's signature.
- Plan defect: the commands table did not list the two prerequisites above.
- Finding (plan, not executor): the service-class `updateProduct` sample invalidates `getProduct` and `searchProducts` but not `getProductsByCategory`, as the plan prescribed. A changed product also makes its category list stale.
- Action: plan amended (prerequisites note). Verdict on the work: PASS. Sample gap reported to operator as a follow-up.
