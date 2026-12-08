# Plan 001: `@cached` keeps one cache per instance and `cacheOf` exposes it for invalidation

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `.agents/.plans/cached-v2/README.md` — unless a reviewer dispatched you
> and told you they maintain the index.
>
> **Drift check (run first)**:
> `git diff --stat 389d768..HEAD -- src/cache.ts src/index.ts src/cache.decorator.test.ts`
> If any of these files changed since this plan was written, compare the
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
> **Revision 2026-12-08 (guard final)**: the done criterion
> `grep -rn "eslint-disable" src/` returns no matches was wrong about the
> baseline. Six such comments already exist in `src/cache.core.test.ts` and
> `src/cache.edge-cases.test.ts`, both out of scope. The criterion now
> checks that this change adds none.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED — changes the default behaviour of a public decorator (intended, shipped as a major version)
- **Depends on**: none
- **Wave**: 1
- **Category**: bug
- **Planned at**: commit `389d768` (`feat/cached-v2`; source identical to `origin/main` `39733ae`), 2026-12-08
- **Issue**: <https://github.com/humanspeak/memory-cache/issues/196>

## Why this matters

Today `@cached` creates one `MemoryCache` per decorated method and hides it in
a closure. That has two costs, both reported in issue #196:

1. Every instance of a class shares the same entries, keyed only by method
   name and arguments. If a method's result depends on instance state (a
   tenant, a database client), instance B is handed instance A's result.
2. Nothing outside the decorator can reach the cache, so a write method such
   as `changeUser()` cannot invalidate what `getUser()` cached.

After this plan, each instance gets its own cache by default (`scope:
'class'` restores the old sharing), and a new exported `cacheOf(instance,
method)` returns a small handle that deletes, checks, and clears entries by
the method's own arguments, and exposes the underlying `MemoryCache`. This is
a breaking change and ships as v2.0.0.

## Current state

- `src/cache.ts` — the whole library. `CachedDecoratorOptions` is at lines
  167–171; the `cached` decorator and its JSDoc are at lines 1046–1161 (end of
  file). `fnv1aHash` (line 1037) and `isPromiseLike` (line 264) are existing
  private helpers you will reuse.
- `src/index.ts` — public exports (13 lines).
- `src/cache.decorator.test.ts` — 1218 lines of decorator tests. Exactly one
  test asserts the old cross-instance sharing (lines 236–257).

The options type today (`src/cache.ts:167-171`):

```ts
export type CachedDecoratorOptions<T = unknown> = CacheOptions<T> & {
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    keyGenerator?: (_args: any[]) => string
    hashKeys?: boolean
}
```

The decorator today (`src/cache.ts:1082-1161`):

```ts
export function cached<T>(options: CachedDecoratorOptions<T> = {}) {
    const { keyGenerator, hashKeys, ...cacheOptions } = options
    const inFlight = new Map<string, Promise<Awaited<T>>>()
    const asyncKeys = new Set<string>()
    const userHooks = cacheOptions.hooks as CacheHooks<Awaited<T>> | undefined
    const cache = new MemoryCache<Awaited<T>>({
        ...(cacheOptions as CacheOptions<Awaited<T>>),
        hooks: {
            ...userHooks,
            onEvict: (ctx) => {
                asyncKeys.delete(ctx.key)
                inFlight.delete(ctx.key)
                userHooks?.onEvict?.(ctx)
            },
            onExpire: (ctx) => {
                /* same three lines, calling userHooks.onExpire */
            },
            onDelete: (ctx) => {
                /* same three lines, calling userHooks.onDelete */
            }
        }
    })

    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
        const originalMethod = descriptor.value

        // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
        descriptor.value = function (...args: any[]) {
            let argKey: string
            if (keyGenerator) {
                argKey = keyGenerator(args)
            } else if (hashKeys) {
                argKey = fnv1aHash(JSON.stringify(args))
            } else {
                argKey = JSON.stringify(args)
            }
            const key = `${propertyKey}:${argKey}`

            const cached = cache['read'](key, 'get', true)
            if (cached.found) {
                if (asyncKeys.has(key)) {
                    return Promise.resolve(cached.value)
                }
                return cached.value
            }

            const existing = inFlight.get(key)
            if (existing) {
                return existing
            }

            const result = originalMethod.apply(this, args)

            if (isPromiseLike(result)) {
                const promise = Promise.resolve(result)
                    .then((value) => {
                        asyncKeys.add(key)
                        cache.set(key, value)
                        return value
                    })
                    .finally(() => {
                        inFlight.delete(key)
                    })

                inFlight.set(key, promise)
                return promise
            }

            cache.set(key, result)
            return result
        }

        return descriptor
    }
}
```

The one existing test that pins the old behaviour
(`src/cache.decorator.test.ts:235-257`):

```ts
describe('Multiple instances', () => {
    it('should share cache across instances', () => {
        class TestClass {
            static callCount = 0

            @cached<string>()
            getValue(id: string): string {
                TestClass.callCount++
                return `value-${id}`
            }
        }

        const instance1 = new TestClass()
        const instance2 = new TestClass()

        TestClass.callCount = 0

        instance1.getValue('123')
        instance2.getValue('123')

        // Same cache key, same value - only 1 call
        expect(TestClass.callCount).toBe(1)
    })
```

`src/index.ts` today:

```ts
export { CacheConfigError, MemoryCache, cached } from './cache.js'
export type {
    CacheHooks,
    CacheOptions,
    CacheStats,
    CachedDecoratorOptions,
    OnDeleteContext,
    OnEvictContext,
    OnExpireContext,
    OnHitContext,
    OnMissContext,
    OnSetContext
} from './cache.js'
```

Facts about `MemoryCache` you will rely on (already true, do not change):

- `new MemoryCache(options)` throws `CacheConfigError` for invalid options.
- `delete(key)` returns `true` only if an entry existed, and then fires
  `onDelete` with `source: 'delete'`.
- `clear()` fires `onDelete` with `source: 'clear'` for every entry.
- `has(key)` returns whether a live entry exists.
- The decorator reads through the private method with
  `cache['read'](key, 'get', true)`; keep using that exact form.

### Repo conventions that apply

- TypeScript with `experimentalDecorators: true` (legacy decorators:
  `target, propertyKey, descriptor`). Do not move to standard decorators.
- Zero runtime dependencies. Add none.
- Suppress lint warnings with `// trunk-ignore(<linter>/<rule>)` comments,
  **never** `eslint-disable`. See the excerpts above for the form.
- New helpers are arrow functions (`const foo = () => {}`), not `function`
  declarations. The only exceptions are the decorator's returned function and
  the method wrapper, which need a dynamic `this` and so must stay `function`
  expressions. Leave the existing `export function cached`, `fnv1aHash`, and
  `isPromiseLike` declarations as they are.
- Every exported symbol and every non-trivial helper gets Google-style JSDoc
  (`@param`, `@returns`, `@throws`, `@example`) that describes behaviour. Match
  the JSDoc density of the existing `cached` block at `src/cache.ts:1046-1081`.
- Formatting and lint authority is Trunk (`.trunk/trunk.yaml`): `trunk fmt`
  and `trunk check`. Do not use the `lint` / `format` package scripts as gates.
- Package manager is pnpm (`packageManager: pnpm@12.6.0`). Run tests through
  package scripts only; never run `bun test` or bare `vitest`.
- Test files are `src/cache.<topic>.test.ts`, import from `'./cache.js'`, and
  use `describe` / `it` / `expect` / `vi` from `vitest`. Structural exemplar:
  `src/cache.decorator.test.ts:1-26`.

### Required public semantics

This is the contract. Plan 002 documents exactly this, so do not deviate.

**New options** on `CachedDecoratorOptions`:

| Option  | Type                    | Default         | Meaning                                                                 |
| ------- | ----------------------- | --------------- | ----------------------------------------------------------------------- |
| `scope` | `'instance' \| 'class'` | `'instance'`    | `'instance'`: one cache per `this`. `'class'`: one cache shared by all. |
| `name`  | `string`                | the method name | The string `cacheOf(instance, name)` looks the method up by.            |

#### Scope rules

- `'instance'`: state is held in a `WeakMap` keyed on the `this` value of the
  call, created on first use, and garbage-collected with the instance. For a
  `static` method `this` is the class constructor, so each class (including a
  subclass calling an inherited static) gets its own cache.
- `'class'`: one state shared by every caller. This is the v1 behaviour.
- If `this` is not an object or function (an unbound call such as
  `const f = svc.getUser; f('1')`), the call uses the shared state instead of
  throwing. The decorator must never throw because of `this`.
- Options are validated when the decorator factory runs, exactly as today:
  `cached({ maxSize: -1 })` throws `CacheConfigError` immediately, before any
  call.
- Cache keys are unchanged: `` `${propertyKey}:${argKey}` ``. Hooks keep
  receiving that key. User hooks are shared by every instance's cache.
- Each per-instance state has its own `MemoryCache`, in-flight map, and
  async-key set. `maxSize`, `maxWeight`, and `ttl` therefore apply per
  instance under `'instance'` scope.

**`cacheOf`** (new export)

```ts
cacheOf(instance, instance.method) // typed by the method's parameters
cacheOf<T>(instance, 'name') // by name; arguments are untyped
```

Both return a `CachedMethodHandle`:

| Member            | Behaviour                                                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `cache`           | The underlying `MemoryCache` for that instance (or the shared one under `'class'` scope).                                                       |
| `key(...args)`    | The cache key string the decorator uses for those arguments.                                                                                    |
| `has(...args)`    | `true` if a live entry exists for those arguments.                                                                                              |
| `delete(...args)` | Removes the entry for those arguments and discards any in-flight call for them. Returns `true` if either an entry or an in-flight call existed. |
| `clear()`         | Removes every entry and discards every in-flight call for that instance's cache of this method.                                                 |

- The by-name lookup walks from `instance` up its prototype chain, so it finds
  instance methods (registered on the prototype), static methods (registered
  on the constructor), and inherited methods.
- `cacheOf` throws `TypeError` when the function is not a `@cached` method or
  no method with that name is registered.
- Two `@cached` methods on the same class with the same resolved name throw
  `CacheConfigError` when the class is defined.
- **In-flight invalidation**: if `delete(...args)` or `clear()` runs while an
  async call for that key is pending, the pending call still resolves for its
  callers, but its result is **not** written to the cache. Without this, a
  write method that invalidates during a concurrent read would have its
  invalidation silently undone.

## Commands you will need

Commands are taken from `package.json` and `.github/workflows/run-tests.yml`
at `39733ae`. They were not run while writing this plan because the planning
checkout had no `node_modules`; the reference implementation below was
typechecked and exercised separately (see Step 2).

| Purpose           | Command                                         | Expected on success       |
| ----------------- | ----------------------------------------------- | ------------------------- |
| Install           | `pnpm install --frozen-lockfile`                | exit 0                    |
| Focused tests     | `pnpm test:only -- src/cache.cacheOf.test.ts`   | all pass (after Step 2)   |
| Decorator tests   | `pnpm test:only -- src/cache.decorator.test.ts` | all pass                  |
| All tests         | `pnpm test:only`                                | all pass                  |
| Typecheck         | `pnpm check`                                    | exit 0, no errors         |
| Build             | `pnpm build`                                    | exit 0, declarations emit |
| Lint              | `trunk check`                                   | exit 0                    |
| Format your files | `trunk fmt <paths...>`                          | exit 0                    |

`pnpm check` typechecks test files too (`tsconfig.json` includes
`src/**/*.ts`).

## Scope

**In scope** (the only files you should modify):

- `src/cache.ts`
- `src/index.ts`
- `src/cache.decorator.test.ts` (only the `Multiple instances` block, lines 235–257)
- `src/cache.cacheOf.test.ts` (create)
- `.agents/.plans/cached-v2/README.md` (status row only)

**Out of scope** (do NOT touch, even though they look related):

- `README.md` and everything under `docs/` — plan 002 owns all documentation.
- `package.json` — do **not** bump the version. The release workflow bumps it
  from the pull request's `major` label.
- The `MemoryCache` class body (`src/cache.ts:295-1030`). This plan changes
  only the decorator section and the options type.
- Standard (TC39) decorator support, per-entry TTL, or passing a user-owned
  `MemoryCache` into `@cached`. None are part of this change.
- The pre-existing quirk where an async result too large for `maxWeight`
  leaves its key in the async-key set. Preserve current behaviour.

## Git workflow

- Work directly in the checkout you were given. Do not create a branch.
- Do NOT commit, push, or open a PR. The reviewer snapshots your working
  tree and writes the commits, using conventional commit messages.

## Steps

### Step 1: Write failing tests for the new contract

Create `src/cache.cacheOf.test.ts`, modelled on the header and style of
`src/cache.decorator.test.ts:1-26`. Import
`{ CacheConfigError, cached, cacheOf } from './cache.js'`. Write one test per
bullet in the "Test plan" section below.

Then, in `src/cache.decorator.test.ts`, replace the test
`'should share cache across instances'` (lines 236–257) with two tests:

- `'should keep a separate cache per instance by default'` — same class, but
  the method returns `` `${this.tenant}:${id}` `` from a constructor-provided
  `tenant`; two instances with different tenants must return their own value
  and the call count must be 2.
- `'should share cache across instances with scope: class'` — the original
  test body with `@cached<string>({ scope: 'class' })`; call count stays 1.

Do not change any other test in that file.

**Verify**: `pnpm test:only -- src/cache.cacheOf.test.ts` → FAILS. The
failures must be for the expected reasons: `cacheOf` is not exported
(`cacheOf is not a function` or an import/type error), and the isolation
assertion receives instance A's value for instance B. If any new
`cacheOf`/isolation test passes at this point, the reproduction is wrong:
STOP and report.

`pnpm check` is expected to fail here (unknown `cacheOf`, unknown `scope`
option). That is fine until Step 2.

### Step 2: Implement per-instance state and `cacheOf` in `src/cache.ts`

1. Extend `CachedDecoratorOptions` (line 167) with `scope?: CachedScope` and
   `name?: string`, add an exported `CachedScope` type, and extend the JSDoc
   block above the type with `@property` entries for both, including the
   default values and one `@example` using `scope: 'class'`.
2. Replace the decorator section (from the `cached` JSDoc at line 1046 to the
   end of the file) with the shape below.

The following reference implementation was typechecked with TypeScript 6.0.3
(`strict`, `experimentalDecorators`) and run against 26 behaviour checks
covering every rule in "Required public semantics". Use it as the target
shape. You still own the result: add the JSDoc, and make the gates pass.

```ts
/** Where a `@cached` method keeps its cache. */
export type CachedScope = 'instance' | 'class'

/** Per-owner runtime state behind one decorated method. */
type CachedState<V> = {
    cache: MemoryCache<V>
    inFlight: Map<string, Promise<V>>
    asyncKeys: Set<string>
}

/** Links a decorated method to its state lookup and key builder. */
type CachedBinding = {
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    stateFor: (owner: unknown) => CachedState<any>
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    keyFor: (args: any[]) => string
}

// trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
type AnyMethod = (...args: any[]) => any

// trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
export type CachedMethodHandle<T, A extends unknown[] = any[]> = {
    readonly cache: MemoryCache<T>
    key: (...args: A) => string
    has: (...args: A) => boolean
    delete: (...args: A) => boolean
    clear: () => void
}

const bindingsByMethod = new WeakMap<object, CachedBinding>()
const bindingsByName = new WeakMap<object, Map<string, CachedBinding>>()

const isWeakKey = (value: unknown): value is object =>
    (typeof value === 'object' && value !== null) || typeof value === 'function'

const findBindingByName = (owner: unknown, name: string): CachedBinding | undefined => {
    let current: unknown = owner
    while (isWeakKey(current)) {
        const binding = bindingsByName.get(current)?.get(name)
        if (binding) return binding
        current = Object.getPrototypeOf(current)
    }
    return undefined
}

type CacheOf = {
    <F extends AnyMethod>(
        instance: object,
        method: F
    ): CachedMethodHandle<Awaited<ReturnType<F>>, Parameters<F>>
    <T = unknown>(instance: object, name: string): CachedMethodHandle<T>
}

export const cacheOf: CacheOf = (instance: object, method: AnyMethod | string) => {
    const binding =
        typeof method === 'string'
            ? findBindingByName(instance, method)
            : bindingsByMethod.get(method)
    if (!binding) {
        throw new TypeError(
            typeof method === 'string'
                ? `cacheOf: no @cached method named "${method}" on this object`
                : 'cacheOf: the given function is not a @cached method'
        )
    }
    const state = binding.stateFor(instance)
    return {
        cache: state.cache,
        key: (...args: unknown[]) => binding.keyFor(args),
        has: (...args: unknown[]) => state.cache.has(binding.keyFor(args)),
        delete: (...args: unknown[]) => {
            const key = binding.keyFor(args)
            const pending = state.inFlight.delete(key)
            const removed = state.cache.delete(key)
            return removed || pending
        },
        clear: () => {
            state.inFlight.clear()
            state.cache.clear()
            state.asyncKeys.clear()
        }
    }
}

export function cached<T>(options: CachedDecoratorOptions<T> = {}) {
    const { keyGenerator, hashKeys, scope = 'instance', name, ...cacheOptions } = options
    const userHooks = cacheOptions.hooks as CacheHooks<Awaited<T>> | undefined

    const createState = (): CachedState<Awaited<T>> => {
        const inFlight = new Map<string, Promise<Awaited<T>>>()
        const asyncKeys = new Set<string>()
        const forget = (key: string) => {
            asyncKeys.delete(key)
            inFlight.delete(key)
        }
        const cache = new MemoryCache<Awaited<T>>({
            ...(cacheOptions as CacheOptions<Awaited<T>>),
            hooks: {
                ...userHooks,
                onEvict: (ctx) => {
                    forget(ctx.key)
                    userHooks?.onEvict?.(ctx)
                },
                onExpire: (ctx) => {
                    forget(ctx.key)
                    userHooks?.onExpire?.(ctx)
                },
                onDelete: (ctx) => {
                    forget(ctx.key)
                    userHooks?.onDelete?.(ctx)
                }
            }
        })
        return { cache, inFlight, asyncKeys }
    }

    // Created eagerly so invalid options still throw at decoration time. It
    // is the only state under `scope: 'class'`, and the fallback when a
    // method is called without an object `this`.
    const sharedState = createState()
    const instanceStates = new WeakMap<object, CachedState<Awaited<T>>>()
    const stateFor = (owner: unknown): CachedState<Awaited<T>> => {
        if (scope === 'class' || !isWeakKey(owner)) return sharedState
        let state = instanceStates.get(owner)
        if (!state) {
            state = createState()
            instanceStates.set(owner, state)
        }
        return state
    }

    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
        const originalMethod = descriptor.value

        // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
        const keyFor = (args: any[]): string => {
            let argKey: string
            if (keyGenerator) {
                argKey = keyGenerator(args)
            } else if (hashKeys) {
                argKey = fnv1aHash(JSON.stringify(args))
            } else {
                argKey = JSON.stringify(args)
            }
            return `${propertyKey}:${argKey}`
        }

        // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
        const wrapper = function (this: unknown, ...args: any[]) {
            const key = keyFor(args)
            const state = stateFor(this)

            const hit = state.cache['read'](key, 'get', true)
            if (hit.found) {
                if (state.asyncKeys.has(key)) {
                    return Promise.resolve(hit.value)
                }
                return hit.value
            }

            const existing = state.inFlight.get(key)
            if (existing) {
                return existing
            }

            const result = originalMethod.apply(this, args)

            if (isPromiseLike(result)) {
                const promise: Promise<Awaited<T>> = Promise.resolve(result as Awaited<T>)
                    .then((value) => {
                        // Only the call still registered as in flight may
                        // write. cacheOf().delete()/clear() unregisters it.
                        if (state.inFlight.get(key) === promise) {
                            state.asyncKeys.add(key)
                            state.cache.set(key, value)
                        }
                        return value
                    })
                    .finally(() => {
                        if (state.inFlight.get(key) === promise) {
                            state.inFlight.delete(key)
                        }
                    })

                state.inFlight.set(key, promise)
                return promise
            }

            state.cache.set(key, result)
            return result
        }

        const binding: CachedBinding = { stateFor, keyFor }
        const bindingName = name ?? propertyKey
        let names = bindingsByName.get(target)
        if (!names) {
            names = new Map()
            bindingsByName.set(target, names)
        }
        if (names.has(bindingName)) {
            throw new CacheConfigError(
                `@cached name "${bindingName}" is already used on this class`
            )
        }
        names.set(bindingName, binding)
        bindingsByMethod.set(wrapper, binding)

        descriptor.value = wrapper
        return descriptor
    }
}
```

Notes on the load-bearing parts:

- `keyFor(args)` runs **before** `stateFor(this)` and before any cache access,
  as today, so a throwing `keyGenerator` or a circular argument still throws
  from the call (existing tests at `src/cache.decorator.test.ts:294` and `:935`
  cover this).
- `target` is the prototype for instance methods and the constructor for
  static methods. Registering names on `target` is what makes the prototype
  walk in `findBindingByName` work for instances, statics, and subclasses.
- The `=== promise` identity checks are what implement in-flight
  invalidation. Do not simplify them away.

3. In `src/index.ts`, add `cacheOf` to the value export and
   `CachedMethodHandle` and `CachedScope` to the type export, keeping each
   list alphabetised the way it is now.

**Verify**: `pnpm test:only -- src/cache.cacheOf.test.ts` → every Step 1 test
now PASSES.

### Step 3: Write the JSDoc

Add Google-style JSDoc to: `CachedScope`, `CachedMethodHandle` (one
`@property` per member, matching the table in "Required public semantics"),
`cacheOf` (`@param`, `@returns`, `@throws {TypeError}`, and an `@example`
showing `cacheOf(this, this.getUser).delete(id)` inside a write method),
`isWeakKey`, and `findBindingByName`. Update the `cached` JSDoc block: the
sentence "Each decorated method receives its own isolated {@link MemoryCache}
instance" must now say that each decorated method keeps one cache per
instance by default and one shared cache under `scope: 'class'`; add
`@param` lines for `options.scope` and `options.name`, and
`@throws {CacheConfigError}` for invalid options and duplicate names.

**Verify**: `pnpm check` → exit 0.

### Step 4: Run the full gate

Run, in order:

```bash
trunk fmt src/cache.ts src/index.ts src/cache.decorator.test.ts src/cache.cacheOf.test.ts
pnpm test:only
pnpm check
pnpm build
trunk check
```

**Verify**: every command exits 0. `pnpm test:only` reports all suites
passing, including the new file and the two replaced tests. `pnpm build`
emits `dist/index.d.ts`; confirm with
`grep -c "cacheOf" dist/index.d.ts dist/cache.d.ts` → at least one match in
one of the two files.

## Test plan

Anchor: the Step 1 tests. Against current code they fail because `cacheOf`
does not exist and because two instances share one cache. After Step 2 they
pass.

Tests to write in `src/cache.cacheOf.test.ts` (one `it` each):

### Scope tests

- Default scope isolates instances: two instances with different state return
  their own values for the same argument.
- A hit in one instance does not count as a hit in another (call counts).
- `scope: 'class'` shares entries across instances, and
  `cacheOf(a, a.m).cache === cacheOf(b, b.m).cache`.
- Under default scope, `cacheOf(a, a.m).cache !== cacheOf(b, b.m).cache`.
- Static method: `cacheOf(Klass, Klass.staticMethod).has(...)` is `true`
  after a call; a subclass calling the inherited static gets its own cache.
- An unbound call (`const f = obj.method; f('x')` on a method that does not
  use `this`) does not throw and is cached on the second call.
- `expect(() => cached({ maxSize: -1 })).toThrow(CacheConfigError)` — invalid
  options still throw when the factory runs.

### `cacheOf` by method reference

- `delete(...args)` returns `true` then `false`, and the next call recomputes.
- `delete` on one instance leaves the other instance's entry intact.
- `has(...args)` reflects presence without calling the method.
- `key(...args)` returns `'methodName:["arg"]'` by default, the
  `keyGenerator` result with the `methodName:` prefix when one is set, and a
  hashed key when `hashKeys` is set.
- `clear()` empties only that instance's cache for that method; another
  `@cached` method on the same instance keeps its entries.
- `.cache.getStats()` returns per-instance statistics.
- Throws `TypeError` for a function that is not a `@cached` method.

### `cacheOf` by name

- `cacheOf(instance, 'methodName')` resolves to the same cache as the method
  reference form.
- A custom `name: 'users'` is found by `cacheOf(instance, 'users')`.
- An inherited method is found from a subclass instance.
- Throws `TypeError` for an unknown name.
- Two `@cached` methods with the same explicit `name` on one class throw
  `CacheConfigError` at class definition.

### Async and hooks

- Single-flight still holds per instance: two concurrent calls on one
  instance run the method once.
- In-flight invalidation: start an async call, call
  `cacheOf(i, i.m).delete(...)` before it resolves → `delete` returns `true`,
  the pending promise still resolves with its value, `has(...)` is `false`
  afterwards, and the next call runs the method again and is then cached.
- `clear()` during an in-flight call also prevents the stale write.
- `handle.delete(...)` fires the user `onDelete` hook once with
  `source: 'delete'` and the same key that `handle.key(...)` returns.

**Types** (checked by `pnpm check`)

- A `// @ts-expect-error` line on `cacheOf(this, this.getUser).delete(42)`
  where `getUser(id: string)`, proving arguments are typed from the method.

Use fake timers (`vi.useFakeTimers()` / `vi.useRealTimers()`) only where a
TTL is involved, following `src/cache.decorator.test.ts:118-147`. For the
in-flight tests, control resolution with a manually resolved promise rather
than real timers.

Verification: `pnpm test:only` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm test:only` exits 0; `src/cache.cacheOf.test.ts` exists and passes
- [ ] The Step 1 tests failed before Step 2 and pass after it
- [ ] `pnpm check` exits 0
- [ ] `pnpm build` exits 0
- [ ] `trunk check` exits 0
- [ ] `grep -n "cacheOf" src/index.ts` returns a match
- [ ] `grep -n "CachedMethodHandle\|CachedScope" src/index.ts` returns both names
- [ ] The change adds no `eslint-disable` comment: `git diff 46a7288 HEAD -- src | grep -c "^+.*eslint-disable"` prints `0`
- [ ] `grep -n "should share cache across instances'" src/cache.decorator.test.ts` returns no matches (the old title is gone)
- [ ] `git status --short` lists only the in-scope source and test files
- [ ] `git diff HEAD -- package.json` is empty
- [ ] (reviewer) `.agents/.plans/cached-v2/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The code at `src/cache.ts:167-171` or `:1082-1161` does not match the
  excerpts in "Current state".
- Any existing test outside the `Multiple instances` block fails after
  Step 2. That means the change altered behaviour this plan did not intend;
  report the test name and failure rather than editing the test.
- The typed overload does not compile under the repository's TypeScript
  version and the fix would loosen `delete` / `has` / `key` to untyped
  arguments.
- Making a gate pass appears to require editing the `MemoryCache` class body,
  `package.json`, or any file under `docs/`.
- A step's verification fails twice after a reasonable fix attempt.

## Maintenance notes

- **Release**: this is a breaking change. The pull request needs the `major`
  label so the release workflow publishes 2.0.0. Plan 002 (documentation and
  migration guide) should merge in the same pull request or immediately
  after, because merging docs changes deploys the site.
- **Reviewer focus**: the `=== promise` identity checks in the wrapper, and
  that `keyFor` still runs before any cache access. Both are easy to "tidy"
  into a regression.
- **Memory**: under the default scope, capacity limits apply per instance, so
  total memory scales with the number of live instances. State is released
  when the instance is collected. Applications that create an instance per
  request get no cross-request hits; `scope: 'class'` is the answer for them.
- **Hooks are shared**: one set of user hook functions serves every
  instance's cache, and hook contexts carry no instance identity. Adding that
  would be a separate hook-contract change.
- **Direct `.cache` access**: `handle.cache.delete(key)` removes an entry but
  does not discard an in-flight call for that key. The handle's own
  `delete` / `clear` are the supported invalidation path.
- **Deferred**: a user-supplied `MemoryCache` shared across several decorated
  methods, and standard (TC39) decorators. Neither was requested.
