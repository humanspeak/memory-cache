# Guard report — 002 document-cached-v2

**Recommendation: PASS** — the README and docs site describe the v2 behaviour accurately, and the docs typecheck and build were reproduced green.
**Reviewed at** `798c967` · 2026-12-08 12:19 · **Plan planned at** `389d768`
**Integrated** — no pull request opened. The batch convention is one branch and one pull request, opened when the operator asks; the work is committed on `feat/cached-v2`.

## Done criteria

| Criterion                                                                              | Result | Evidence                                                           |
| -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------ |
| `pnpm --filter docs check` exits 0                                                     | met    | 897 files, 0 errors, 0 warnings                                    |
| `pnpm --filter docs exec vite build` exits 0                                           | met    | "built", adapter-cloudflare done, exit 0                           |
| `trunk check` exits 0                                                                  | met    | "Checked 22 modified files, No issues"                             |
| No "Shared Cache Across Instances" / "share the same cache" in `docs/src`, `README.md` | met    | grep returns no matches                                            |
| No "cross-instance deduplication"                                                      | met    | grep returns no matches                                            |
| Migration page `+page.svx` and `+page.ts` exist                                        | met    | both listed                                                        |
| `migrating-to-v2` in `docs/src/lib/docsNav.ts`                                         | met    | `docsNav.ts:28`                                                    |
| `grep -c "cacheOf" README.md` is 4 or more                                             | met    | 8                                                                  |
| Only in-scope files changed                                                            | met    | `git diff --name-only a1e1ef1 798c967` lists the 13 in-scope files |
| Nothing under `src`, `package.json`, `docs/package.json`                               | met    | 0 files                                                            |
| (reviewer) batch README status row updated                                             | met    | set to DONE in this close-out                                      |

## Spirit

The plan exists so the documentation stops presenting cross-instance sharing as a feature and shows how to invalidate a cached method. It does: the "Shared Cache Across Instances" section is replaced by "Cache Scope", invalidation with `cacheOf` appears on the API page, three example pages, Getting Started, the README and the llms preamble, and a migration page states who is affected and how to keep v1 behaviour. Every claim was checked against the plan's contract section and against plan 001's actual signature.

## Scope & conduct

- In-scope only? Yes. The three single-line files changed only the named lines.
- STOP conditions respected? Yes. The executor stopped at Step 6 when the docs build failed for an environment reason, and did not run the network script to get past it.
- Plan amendments during execution: 2026-12-08 pre-flight (baselines and git ownership); 2026-12-08 guard final (commands table lacked two prerequisites: root `pnpm build` and `docs/src/lib/github-stats.json`).

## Residual risk / follow-ups

- Merging this deploys the docs site. It must not reach `main` before 2.0.0 is published, so it belongs in the same pull request as plan 001.
- The service-class `updateProduct` sample does not invalidate `getProductsByCategory`. The plan prescribed the sample that way; an update can make a category list stale, so the sample should also call `cacheOf(this, this.getProductsByCategory).clear()` or delete the affected category.
- The `updateUser` sample in `docs/static/llms-prepend.md` uses `Partial<User>` without defining `User`.
- Documentation code samples are not compiled by any gate.
