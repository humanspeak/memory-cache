# Plan 002: README and docs site describe per-instance `@cached`, `cacheOf`, and the v2 migration

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `.agents/.plans/cached-v2/README.md` — unless a reviewer dispatched you
> and told you they maintain the index.
>
> **Drift check (run first)**:
> `git diff --stat 389d768..HEAD -- README.md docs/src docs/static/llms-prepend.md`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.
>
> **Revision 2026-12-08**: pre-flight for dispatch. The batch now runs on one
> shared branch (`feat/cached-v2`, tip `389d768`, source identical to
> `39733ae`) and a reviewer owns git and the batch index. Do not create a
> branch, commit, or edit the batch `README.md`. The scope checks in "Done
> criteria" are re-anchored from `origin/main` to your uncommitted working
> tree, because the branch already carries unrelated commits.
>
> **Revision 2026-12-08 (guard final)**: the commands table omitted two
> prerequisites for a fresh checkout. `pnpm --filter docs check` and the docs
> build both need the root library built first (`pnpm build`), and the build
> needs the git-ignored `docs/src/lib/github-stats.json`, which
> `docs/scripts/fetch-github-stats.ts` creates over the network. The executor
> stopped at this, as the STOP conditions require; the reviewer ran both
> gates in a checkout that had the prerequisites.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW — prose and code samples only; no runtime code
- **Depends on**: none (the API contract is inlined below; see "Maintenance notes" for merge order)
- **Wave**: 1
- **Category**: docs
- **Planned at**: commit `389d768` (`feat/cached-v2`; source identical to `origin/main` `39733ae`), 2026-12-08
- **Issue**: <https://github.com/humanspeak/memory-cache/issues/196>

## Why this matters

Version 2.0.0 changes how the `@cached` decorator behaves and adds a new
export. The documentation currently states the opposite of the new default:
the API page has a section titled "Shared Cache Across Instances" that
presents sharing as a feature. No page shows how to invalidate a cached
method result, which is the question issue #196 asked. After this plan, the
README and the docs site (<https://memory.svelte.page>) describe the v2
behaviour, show invalidation with `cacheOf`, and include a migration guide for
people upgrading from v1.

## The v2 API you are documenting

A separate plan (001) implements this. You do not need its code; everything
you may state is here. Do not document anything that is not in this section.

**Changed default.** In v1, all instances of a class shared one cache per
`@cached` method. In v2, each instance has its own cache by default.

**New decorator options** (in addition to the existing `maxSize`,
`maxWeight`, `sizeCalculation`, `ttl`, `hooks`, `keyGenerator`, `hashKeys`):

| Option  | Type                    | Default         | Description                                                                           |
| ------- | ----------------------- | --------------- | ------------------------------------------------------------------------------------- |
| `scope` | `'instance' \| 'class'` | `'instance'`    | `'instance'` keeps one cache per instance. `'class'` shares one cache (v1 behaviour). |
| `name`  | `string`                | the method name | The name `cacheOf(instance, name)` looks the method up by.                            |

### Scope rules

- `'instance'`: the cache belongs to the object the method is called on. It
  is created on first use and released when the object is garbage-collected.
- `'class'`: one cache shared by every instance — identical to v1.
- `maxSize`, `maxWeight`, and `ttl` apply to each instance's cache
  separately under `'instance'` scope.
- For a `static` method, the "instance" is the class itself, so a subclass
  calling an inherited static method gets its own cache.
- If a method is called without an object `this` (an unbound call such as
  `const f = svc.getUser; f('1')`), it uses one shared fallback cache instead
  of throwing.
- Hooks passed to `@cached` are shared by all instances' caches. Hook
  contexts do not identify the instance.
- Cache keys are unchanged: `methodName:` followed by the argument key (for
  example `getUser:["123"]`).

### New export `cacheOf`

```ts
import { cached, cacheOf } from '@humanspeak/memory-cache'

cacheOf(instance, instance.method) // arguments typed from the method
cacheOf<T>(instance, 'name') // lookup by name; arguments untyped
```

It returns a handle with these members:

| Member            | Behaviour                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `delete(...args)` | Removes the cached result for those arguments and discards any in-flight call for them. Returns `true` if either existed. |
| `has(...args)`    | `true` if a live cached result exists for those arguments.                                                                |
| `clear()`         | Removes every cached result of that method for that instance.                                                             |
| `key(...args)`    | The cache key string used for those arguments.                                                                            |
| `cache`           | The underlying `MemoryCache`, for statistics, iteration, or prefix deletion.                                              |

- Arguments passed to `delete` / `has` / `key` are the same arguments the
  method takes. They go through the same `keyGenerator` / `hashKeys` /
  `JSON.stringify` path as the decorator, so callers never build key strings.
- The by-name form finds inherited methods and static methods.
- `cacheOf` throws `TypeError` if the function is not a `@cached` method or
  the name is unknown.
- Two `@cached` methods on one class with the same `name` throw
  `CacheConfigError` when the class is defined.
- If `delete` or `clear` runs while an async call is still pending, that
  call still resolves for its callers but its result is not cached. This keeps
  an invalidation from being undone by a read that started earlier.
- `handle.cache.delete(key)` removes an entry but does **not** discard a
  pending call; `handle.delete(...args)` is the supported way to invalidate.

**New exported types**: `CachedMethodHandle`, `CachedScope`.

**Canonical example** (use this shape wherever you show invalidation):

```typescript
import { cached, cacheOf } from '@humanspeak/memory-cache'

class UserService {
    @cached<User>({ ttl: 60_000 })
    async getUser(id: string): Promise<User> {
        return await database.findUser(id)
    }

    async updateUser(id: string, patch: Partial<User>): Promise<void> {
        await database.updateUser(id, patch)
        cacheOf(this, this.getUser).delete(id)
    }

    async deleteUser(id: string): Promise<void> {
        await database.deleteUser(id)
        cacheOf(this, this.getUser).delete(id)
    }
}
```

**Migration facts** (the full content of the migration guide):

1. Who is affected: code that creates more than one instance of a class with
   `@cached` methods **and** relied on a result cached by one instance being
   returned to another — typically a service constructed per request. A
   single long-lived instance (a singleton service) behaves exactly as before.
2. To keep v1 behaviour for a method, add `scope: 'class'`.
3. Capacity is now per instance: `maxSize: 100` means 100 entries per
   instance, not 100 in total.
4. Nothing else changed: `MemoryCache`, key formats, hooks, `keyGenerator`,
   `hashKeys`, async single-flight, and TTL behave as in v1. No `tsconfig`
   change is needed.
5. New capability: `cacheOf` for invalidation.

## Current state

All excerpts were read at `39733ae`.

- `README.md` — package README. Features list at lines 25–37; the "Method
  Decorator" section at lines 101–164; the API reference entry for the
  decorator at lines 220–227; the "Documentation" section starts at line 346.
- `docs/src/routes/docs/api/cached-decorator/+page.svx` — the decorator API
  page (322 lines). Options table at lines 38–46; the section to replace is
  "Shared Cache Across Instances" at lines 298–310.
- `docs/src/routes/docs/examples/service-class/+page.svx` — service-class
  example; a write method with a "No caching for write operations" comment at
  lines 66–69; "Key Considerations" list at lines 121–126.
- `docs/src/routes/docs/examples/database-caching/+page.svx` — "Key
  Considerations" at lines 82–86.
- `docs/src/routes/docs/examples/async-decorator/+page.svx` — "When to Use
  It" list at lines 114–118.
- `docs/src/routes/docs/getting-started/+page.svx` — "Using the @cached
  Decorator" at lines 69–91; "Next Steps" at lines 140–144.
- `docs/src/lib/docsNav.ts` — sidebar navigation.
- `docs/src/lib/compare-data.ts` — comparison-page data; the shared
  advantages list at lines 18–28.
- `docs/static/llms-prepend.md` — hand-written preamble for the generated
  `llms.txt`; "Method Memoization" section at lines 33–46.
- `docs/src/routes/+page.svelte` — homepage; the stats row at line 153.

The section that is now wrong
(`docs/src/routes/docs/api/cached-decorator/+page.svx:298-310`):

````markdown
### Shared Cache Across Instances

All instances of a class share the same cache for a given decorated method. The cache is created once per `@cached()` declaration, so calls with the same arguments return cached results regardless of which instance makes the call:

```typescript
const service1 = new UserService()
const service2 = new UserService()

await service1.getUser('123') // Executes the method
await service2.getUser('123') // Returns cached result (shared cache)
```

This provides cross-instance deduplication — if multiple instances call the same method with the same arguments, the underlying function only executes once. Note that cache keys are based solely on arguments, with no per-instance discrimination.
````

The last two rows of the options table on the same page (lines 45–46):

```markdown
| `keyGenerator` | `(args: any[]) => string` | — | Custom function to generate cache keys from method arguments |
| `hashKeys` | `boolean` | `false` | Use FNV-1a hashing on serialized arguments for shorter, fixed-length keys |
```

The README API entry (`README.md:220-227`):

````markdown
### `@cached<T>(options?)`

A method decorator for automatic result caching.

```typescript
@cached<ReturnType>({ ttl: 60000, maxSize: 100 })
methodName(args): ReturnType { ... }
```
````

The README feature bullet (`README.md:33`):

```markdown
- **Method Decorator** - `@cached` decorator for automatic memoization
```

The service-class write method
(`docs/src/routes/docs/examples/service-class/+page.svx:66-69`):

```typescript
    // No caching for write operations
    async createProduct(data: Omit<Product, 'id'>): Promise<Product> {
        return await this.db.products.create({ data })
    }
```

and its considerations list (lines 123–126):

```markdown
- **TTL by Method**: Different methods may need different TTLs
- **Max Size**: Limit based on expected unique argument combinations
- **Write Operations**: Don't cache write operations
- **Cache Invalidation**: Consider how updates affect cached data
```

The database-caching considerations (lines 84–86):

```markdown
- **TTL**: Short TTLs (30s-2min) for frequently changing data
- **Invalidation**: Clear cache after writes to the same data
- **Key Generation**: The decorator uses `JSON.stringify(args)` for keys
```

The async-decorator closing list (lines 116–118):

```markdown
- Use `@cached` for service methods that naturally derive a result from their arguments.
- Use `getOrSet()` when the cache key is already explicit or shared outside a class method.
- Avoid caching write operations or methods whose result depends on hidden mutable instance state.
```

The comparison advantage (`docs/src/lib/compare-data.ts:24`):

```ts
        '@cached decorator for method-level memoization — async-aware with in-flight de-duplication',
```

The homepage stat (`docs/src/routes/+page.svelte:153`):

```ts
        { k: 'exports', v: '3', n: 'MemoryCache · cached · types', ac: true },
```

The "Get Started" nav section (`docs/src/lib/docsNav.ts:17-28`):

```ts
export const docsSections: NavSection[] = [
    {
        title: 'Get Started',
        icon: Rocket,
        items: [
            {
                title: 'Getting Started',
                href: '/docs/getting-started',
                icon: Rocket
            }
        ]
    },
```

### Docs-site conventions

- Each docs page is a folder under `docs/src/routes/docs/` holding
  `+page.svx` (Markdown with a Svelte script block) and `+page.ts`.
- Page header pattern — copy it exactly, changing only the strings. From
  `docs/src/routes/docs/api/cached-decorator/+page.svx:1-17`:

    ```svelte
    ---
    title: "@cached Decorator"
    description: API reference for the @cached decorator with sync and async method caching, TTL, LRU eviction, custom key generators, and hashed key support.
    ---

    <script>
      import { getSeoContext } from '@humanspeak/docs-kit'
      const seo = getSeoContext()
      if (seo) {
          seo.title = '@cached Decorator - Memory Cache'
          seo.description = 'API reference for the @cached decorator with sync and async method caching, TTL, LRU eviction, custom key generators, and hashed key support.'
          seo.ogTitle = '@cached Decorator'
          seo.ogTagline = 'Automatic method-level caching with a simple decorator.'
          seo.ogFeatures = ['Method Caching', 'Async Single-Flight', 'TTL Support', 'Hashed Keys']
          seo.ogSlug = 'api-cached-decorator'
      }
    </script>
    ```

    `seo.ogSlug` must be a literal string assigned on its own line; a build
    plugin scans for it to generate the page's social card. `ogFeatures` has
    exactly four short entries.

- `+page.ts` pattern, from
  `docs/src/routes/docs/api/cached-decorator/+page.ts`:

    ```ts
    export const load = () => ({
        title: '@cached Decorator API - Memory Cache',
        description:
            'API reference for the @cached decorator with sync and async method caching, TTL, LRU eviction, custom key generators, and hashed key support.'
    })
    ```

- Sidebar icons come from `@lucide/svelte`, each imported from its deep path
  (for example `import Rocket from '@lucide/svelte/icons/rocket'`).
- Code samples in docs use 4-space indentation and no semicolons.
- Generated files are git-ignored and must not be committed or hand-edited:
  `docs/static/docs/`, `docs/static/compare/`, `docs/static/llms.txt`,
  `docs/static/llms-full.txt`, `docs/static/social-cards/`,
  `docs/src/lib/sitemap-manifest.json`, and the `docs/src/lib/demo-*` files. The build
  regenerates them. `docs/static/llms-prepend.md` **is** hand-written and
  tracked.
- The site reads the package version from the root `package.json`
  automatically. Do not write a version number into any page except where
  this plan says "v2" in prose.
- Formatting and lint authority is Trunk: `trunk fmt` and `trunk check`.
  Suppress lint with `trunk-ignore` comments, never `eslint-disable`.
  `README.md` already opens with `trunk-ignore-all(markdownlint/...)` lines;
  leave them.

## Commands you will need

Commands are taken from `package.json`, `docs/package.json`, and the previous
plan batch in this repo. They were not run while writing this plan because
the planning checkout had no `node_modules`.

| Purpose           | Command                              | Expected on success                          |
| ----------------- | ------------------------------------ | -------------------------------------------- |
| Install           | `pnpm install --frozen-lockfile`     | exit 0                                       |
| Docs typecheck    | `pnpm --filter docs check`           | exit 0, no Svelte or TypeScript errors       |
| Docs build        | `pnpm --filter docs exec vite build` | exit 0; mirrors, llms files, cards generated |
| Lint              | `trunk check`                        | exit 0                                       |
| Format your files | `trunk fmt <paths...>`               | exit 0                                       |

Use `pnpm --filter docs exec vite build`, not `pnpm --filter docs build`: the
package script also fetches GitHub statistics over the network.

## Scope

**In scope** (the only files you should modify):

- `README.md`
- `docs/src/routes/docs/api/cached-decorator/+page.svx`
- `docs/src/routes/docs/api/cached-decorator/+page.ts`
- `docs/src/routes/docs/migrating-to-v2/+page.svx` (create)
- `docs/src/routes/docs/migrating-to-v2/+page.ts` (create)
- `docs/src/routes/docs/getting-started/+page.svx`
- `docs/src/routes/docs/examples/service-class/+page.svx`
- `docs/src/routes/docs/examples/database-caching/+page.svx`
- `docs/src/routes/docs/examples/async-decorator/+page.svx`
- `docs/src/lib/docsNav.ts`
- `docs/src/lib/compare-data.ts` (line 24 only)
- `docs/src/routes/+page.svelte` (line 153 only)
- `docs/static/llms-prepend.md`
- `.agents/.plans/cached-v2/README.md` (status row only)

**Out of scope** (do NOT touch, even though they look related):

- Everything under `src/` — plan 001 owns the runtime and its JSDoc.
- `package.json` and `docs/package.json` — no version or dependency changes.
- The README block between `<!-- docs-kit:ecosystem start -->` and its end
  marker — it is generated by a release step.
- The per-competitor feature rows in `docs/src/lib/compare-data.ts`
  (`'@cached, async-aware'`) and each competitor's `consThem` / verdict text.
  Claims about other libraries need their own research.
- The interactive demos under `docs/src/lib/examples/` and
  `docs/src/routes/examples/`. No new interactive demo is part of this plan.
- Any git-ignored generated file listed in "Docs-site conventions".

## Git workflow

- Work directly in the checkout you were given. Do not create a branch.
- Do NOT commit, push, or open a PR. The reviewer snapshots your working
  tree and writes the commits, using conventional commit messages.

## Steps

There is no failing-test step: this plan changes documentation only and has
no runtime surface. Verification is by `grep` and the docs build.

### Step 1: Rewrite the decorator API page

In `docs/src/routes/docs/api/cached-decorator/+page.svx`:

1. Add two rows to the end of the options table (after `hashKeys`), using the
   wording from "The v2 API you are documenting":
   `scope` and `name`.
2. After the "Hashed Keys" section and before "Important Notes", add a new
   `## Cache Scope` section. It must cover: the default is one cache per
   instance; a two-instance example showing each instance computing its own
   result; `scope: 'class'` with a short example and a sentence on when to
   choose it (stateless methods called from short-lived instances, where
   cross-instance hits matter); that capacity limits apply per instance; the
   static-method rule; and that hooks are shared across instances.
3. After "Cache Scope", add `## Invalidating Cached Results`. It must
   contain: the canonical example verbatim; the handle member table; a
   subsection `### Lookup by Name` showing `cacheOf(this, 'getUser')` and the
   `name` option, stating that arguments are untyped in this form; a
   subsection `### Reaching the Underlying Cache` showing
   `cacheOf(service, service.getUser).cache.getStats()`; and a short note on
   in-flight calls and on preferring `handle.delete(...)` over
   `handle.cache.delete(key)`.
4. Delete the `### Shared Cache Across Instances` subsection (lines 298–310)
   entirely. Its content is superseded by "Cache Scope".
5. In the frontmatter `description`, the `seo.description` string, and the
   `description` in the sibling `+page.ts`, append invalidation to the list of
   covered topics so all three strings stay identical to each other, for
   example ending "...custom key generators, hashed keys, per-instance scope,
   and invalidation with cacheOf." Keep the string under 200 characters.

**Verify**:

- `grep -n "Shared Cache Across Instances" docs/src/routes/docs/api/cached-decorator/+page.svx` → no matches
- `grep -c "cacheOf" docs/src/routes/docs/api/cached-decorator/+page.svx` → 5 or more
- `grep -n "^## Cache Scope\|^## Invalidating Cached Results" docs/src/routes/docs/api/cached-decorator/+page.svx` → two matches

### Step 2: Add the migration guide page and link it in the sidebar

1. Create `docs/src/routes/docs/migrating-to-v2/+page.svx` using the page
   header pattern. Title `Migrating to v2`; `seo.ogSlug = 'migrating-to-v2'`;
   four `ogFeatures` such as `'Per-Instance Caches'`, `'scope: class'`,
   `'cacheOf Invalidation'`, `'One Breaking Change'`. The body must contain,
   in this order: a one-paragraph summary; `## What Changed` (the default
   scope change, with a before/after code sample of two instances); `## Who
Is Affected` (migration fact 1); `## Keeping v1 Behaviour` (the
   `scope: 'class'` sample); `## Capacity Is Per Instance` (migration fact
   3); `## What Did Not Change` (migration fact 4, as a list); `## New:
Invalidation with cacheOf` (the canonical example and a link to
   `/docs/api/cached-decorator`). State only the facts in "Migration facts".
2. Create the sibling `+page.ts` following the `+page.ts` pattern, with
   `title: 'Migrating to v2 - Memory Cache'` and the same description string
   as the page's frontmatter.
3. In `docs/src/lib/docsNav.ts`, add a second item to the "Get Started"
   section after "Getting Started":
   `{ title: 'Migrating to v2', href: '/docs/migrating-to-v2', icon: Milestone }`,
   and add `import Milestone from '@lucide/svelte/icons/milestone'` in
   alphabetical position among the existing icon imports.

**Verify**: `pnpm --filter docs check` → exit 0. If it reports that
`@lucide/svelte/icons/milestone` cannot be resolved, use the already-imported
`Rocket` icon for the new item instead, remove the `Milestone` import, and
re-run.

### Step 3: Update the example pages and Getting Started

1. `docs/src/routes/docs/examples/service-class/+page.svx`: change the
   import in the "Full Example" block to
   `import { cached, cacheOf } from '@humanspeak/memory-cache'`. Replace the
   `createProduct` write method (lines 66–69) with two write methods:
   `createProduct`, which after creating calls
   `cacheOf(this, this.getProductsByCategory).delete(data.category)`, and a
   new `updateProduct(id, patch)`, which after updating calls
   `cacheOf(this, this.getProduct).delete(id)` and
   `cacheOf(this, this.searchProducts).clear()`. Keep the comment explaining
   that writes are not cached and add that they invalidate what they change.
   Replace the last considerations bullet with the first line below and add
   the second line after it:

    ```markdown
    - **Cache Invalidation**: Invalidate affected entries from write methods with `cacheOf`
    - **Scope**: Each service instance has its own cache; use `scope: 'class'` to share one across instances
    ```

2. `docs/src/routes/docs/examples/database-caching/+page.svx`: after the
   "Basic Pattern" section, add `## Invalidating After Writes` with a
   `UserRepository` sample whose `update(id, data)` method writes through
   `prisma.user.update` and then calls
   `cacheOf(this, this.findById).delete(id)`. Change the "Invalidation"
   bullet to:

    ```markdown
    - **Invalidation**: Call `cacheOf(this, this.method).delete(...args)` after writes to the same data
    ```

3. `docs/src/routes/docs/examples/async-decorator/+page.svx`: replace the
   last bullet of "When to Use It" (line 118) with two bullets: one saying
   each instance has its own cache, so results that depend on constructor
   state are safe to cache; and one saying to invalidate with `cacheOf` when a
   write changes what a cached method would return, rather than caching write
   operations.
4. `docs/src/routes/docs/getting-started/+page.svx`: in "Using the @cached
   Decorator", after the existing code block (line 91), add two sentences —
   each instance keeps its own cache, and cached results can be invalidated
   with `cacheOf` — followed by a three-line sample
   (`cacheOf(service, service.getUser).delete('123')`) and a link to
   `/docs/api/cached-decorator`. In "Next Steps", add
   `- Upgrading from v1? Read [Migrating to v2](/docs/migrating-to-v2)`.

**Verify**: `grep -l "cacheOf" docs/src/routes/docs/examples/service-class/+page.svx docs/src/routes/docs/examples/database-caching/+page.svx docs/src/routes/docs/examples/async-decorator/+page.svx docs/src/routes/docs/getting-started/+page.svx`
→ lists all four files.

### Step 4: Update the README

In `README.md`:

1. Line 33: change the feature bullet to:

    ```markdown
    - **Method Decorator** - `@cached` memoization with per-instance caches and `cacheOf` invalidation
    ```

2. In "Method Decorator" (lines 101–164), after the "Hashed Keys" subsection
   and its closing blockquote, add `#### Invalidation` containing the
   canonical example and one sentence on what `cacheOf` returns, then
   `#### Cache Scope` with two or three sentences on the per-instance default
   and a `scope: 'class'` sample.
3. Replace the API reference entry at lines 220–227 with: the same signature
   block; an options table listing `keyGenerator`, `hashKeys`, `scope`, and
   `name` (state above the table that all `MemoryCache` constructor options
   are also accepted); and a new level-3 heading whose text is
   `cacheOf(instance, method)` in a code span (the same style as the
   existing ``### `@cached<T>(options?)` `` heading), with the handle member
   table under it. Match the column alignment style of the existing
   "Constructor Options" table at lines 189–197.
4. Immediately before `## Documentation` (line 346), add `## Migrating from
v1` with migration facts 1–3 as a short list and a link to
   `https://memory.svelte.page/docs/migrating-to-v2`.

**Verify**:

- `grep -c "cacheOf" README.md` → 4 or more
- `grep -n "^## Migrating from v1\|^#### Invalidation\|^#### Cache Scope" README.md` → three matches
- `git diff HEAD -- README.md | grep -c "^[+-].*docs-kit:ecosystem"` → `0`

### Step 5: Update the comparison data, homepage stat, and llms preamble

1. `docs/src/lib/compare-data.ts` line 24: replace the string with
   `'@cached decorator for method-level memoization — async-aware, per-instance caches, and targeted invalidation with cacheOf'`.
   Change nothing else in the file.
2. `docs/src/routes/+page.svelte` line 153: change to
   `{ k: 'exports', v: '4', n: 'MemoryCache · cached · cacheOf · types', ac: true },`.
3. `docs/static/llms-prepend.md`: in "Method Memoization", change the import
   to include `cacheOf`, add an `updateUser(id, patch)` method to the sample
   that calls `cacheOf(this, this.getUser).delete(id)`, and add one sentence
   stating that each instance has its own cache unless `scope: 'class'` is
   set. In "Key Features", change the decorator bullet to:

    ```markdown
    - `@cached` decorator for method-level memoization, with per-instance caches and `cacheOf` invalidation
    ```

**Verify**:

- `grep -n "k: 'exports', v: '4'" docs/src/routes/+page.svelte` → one match
- `grep -c "cacheOf" docs/static/llms-prepend.md docs/src/lib/compare-data.ts` → at least 1 for each file

### Step 6: Run the full gate

```bash
trunk fmt README.md docs/src/routes/docs docs/src/lib/docsNav.ts docs/src/lib/compare-data.ts docs/src/routes/+page.svelte docs/static/llms-prepend.md
pnpm --filter docs check
pnpm --filter docs exec vite build
trunk check
```

**Verify**: every command exits 0. After the build:

- `ls docs/static/docs/migrating-to-v2.md` → the file exists (the generated
  Markdown mirror of the new page)
- `grep -c "cacheOf" docs/static/llms-full.txt` → 5 or more
- `git status --short` → lists only in-scope files; no generated file appears

## Test plan

- No red-first test: this plan has no runtime behaviour. The documentation
  code samples are not compiled by any gate, so accuracy depends on staying
  inside "The v2 API you are documenting".
- Structural verification is the `grep` checks in each step.
- Integration verification is `pnpm --filter docs check` (the new route and
  nav import typecheck) and `pnpm --filter docs exec vite build` (the page
  renders, its mirror and social card generate, and `llms-full.txt` picks up
  the new content).

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm --filter docs check` exits 0
- [ ] `pnpm --filter docs exec vite build` exits 0
- [ ] `trunk check` exits 0
- [ ] `grep -rn "Shared Cache Across Instances\|share the same cache" docs/src README.md` returns no matches
- [ ] `grep -rn "cross-instance deduplication" docs/src README.md` returns no matches
- [ ] `docs/src/routes/docs/migrating-to-v2/+page.svx` and `+page.ts` exist
- [ ] `grep -n "migrating-to-v2" docs/src/lib/docsNav.ts` returns a match
- [ ] `grep -c "cacheOf" README.md` is 4 or more
- [ ] `git status --short` lists only in-scope files
- [ ] `git diff --name-only HEAD -- src package.json docs/package.json` is empty
- [ ] (reviewer) `.agents/.plans/cached-v2/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- An excerpt in "Current state" does not match the file at the stated lines.
- You find yourself wanting to state something about `@cached` or `cacheOf`
  that is not in "The v2 API you are documenting" — for example a method on
  the handle that is not in the table. Report the gap instead of guessing.
- `pnpm --filter docs exec vite build` fails for a reason unrelated to the
  files you edited (for example a network fetch or a missing binding).
- The docs build writes a tracked file you did not intend to change.
- A step's verification fails twice after a reasonable fix attempt.

## Maintenance notes

- **Merge order**: merging changes under `docs/` deploys the site
  (`.github/workflows/cloudflare-deploy.yml`). This plan describes an API
  that exists only once plan 001 is released, so merge it in the same pull
  request as plan 001, or directly after 2.0.0 is published — not before.
- **Reviewer focus**: every statement about scope and `cacheOf` against the
  contract section, especially the in-flight note and the per-instance
  capacity note. Confirm the three description strings for the API page are
  identical.
- **Comparison pages**: only the shared "advantages" line changed. The
  per-competitor rows still say `@cached, async-aware`; revisit them in the
  next competitive-intelligence pass if invalidation becomes a differentiator.
- **Deferred**: an interactive website demo for invalidation, and a reply on
  issue #196 pointing at the release. Both are the maintainer's call.
