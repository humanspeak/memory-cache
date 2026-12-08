/**
 * Context passed to the {@link CacheHooks.onHit} callback when a cache entry
 * is successfully retrieved.
 *
 * @template T - The type of values stored in the cache.
 * @property {string} key - The cache key that was looked up.
 * @property {T | undefined} value - The unwrapped value returned to the caller.
 */
export type OnHitContext<T> = { key: string; value: T | undefined }

/**
 * Context passed to the {@link CacheHooks.onMiss} callback when a cache lookup
 * does not produce a value.
 *
 * @property {string} key - The cache key that was looked up.
 * @property {'not_found' | 'expired'} reason - Why the lookup missed:
 *   `'not_found'` if no entry existed, `'expired'` if the entry's TTL had elapsed.
 */
export type OnMissContext = { key: string; reason: 'not_found' | 'expired' }

/**
 * Context passed to the {@link CacheHooks.onSet} callback when a value is
 * written to the cache.
 *
 * @template T - The type of values stored in the cache.
 * @property {string} key - The cache key being written.
 * @property {T} value - The value that was stored.
 * @property {boolean} isUpdate - `true` when the key already existed (overwrite),
 *   `false` when it is a brand-new entry.
 */
export type OnSetContext<T> = { key: string; value: T; isUpdate: boolean }

/**
 * Context passed to the {@link CacheHooks.onEvict} callback when the
 * least-recently-used entry is removed to stay within entry-count or weight limits.
 *
 * @template T - The type of values stored in the cache.
 * @property {string} key - The cache key of the evicted entry.
 * @property {T | undefined} value - The unwrapped value that was evicted.
 */
export type OnEvictContext<T> = { key: string; value: T | undefined }

/**
 * Context passed to the {@link CacheHooks.onExpire} callback when a
 * TTL-expired entry is removed from the cache.
 *
 * @template T - The type of values stored in the cache.
 * @property {string} key - The cache key of the expired entry.
 * @property {T | undefined} value - The unwrapped value that expired.
 * @property {'get' | 'has' | 'prune'} source - The operation that discovered
 *   the expiration: `'get'` / `'has'` for lazy cleanup, `'prune'` for
 *   proactive cleanup.
 */
export type OnExpireContext<T> = {
    key: string
    value: T | undefined
    source: 'get' | 'has' | 'prune'
}

/**
 * Context passed to the {@link CacheHooks.onDelete} callback when an entry is
 * explicitly removed by the caller.
 *
 * @template T - The type of values stored in the cache.
 * @property {string} key - The cache key that was deleted.
 * @property {T | undefined} value - The unwrapped value that was deleted.
 * @property {'delete' | 'deleteAsync' | 'deleteByPrefix' | 'deleteByMagicString' | 'clear'} source -
 *   The method that triggered the deletion.
 */
export type OnDeleteContext<T> = {
    key: string
    value: T | undefined
    source: 'delete' | 'deleteAsync' | 'deleteByPrefix' | 'deleteByMagicString' | 'clear'
}

/**
 * Callback hooks for observing cache lifecycle events.
 * All hooks are synchronous and errors are silently caught to prevent cache
 * corruption.
 *
 * @template T - The type of values stored in the cache.
 * @property {function} [onHit] - Called after a successful cache read.
 * @property {function} [onMiss] - Called when a key is not found or has expired.
 * @property {function} [onSet] - Called after a value is written (insert or update).
 * @property {function} [onEvict] - Called when an LRU entry is removed to stay within
 *   the entry-count or aggregate-weight limits.
 * @property {function} [onExpire] - Called when a TTL-expired entry is removed.
 * @property {function} [onDelete] - Called when an entry is explicitly deleted by the caller.
 */
export type CacheHooks<T> = {
    onHit?: (_ctx: OnHitContext<T>) => void
    onMiss?: (_ctx: OnMissContext) => void
    onSet?: (_ctx: OnSetContext<T>) => void
    onEvict?: (_ctx: OnEvictContext<T>) => void
    onExpire?: (_ctx: OnExpireContext<T>) => void
    onDelete?: (_ctx: OnDeleteContext<T>) => void
}

/**
 * Configuration options for cache initialization.
 *
 * @template T - The type of values stored in the cache (defaults to `unknown`).
 * @property {number} [maxSize=100] - Maximum number of entries the cache can
 *   hold. When exceeded, the least-recently-used entry is evicted.
 *   Set to `0` to disable the size limit.
 * @property {number} [maxWeight=0] - Maximum aggregate user-defined weight.
 *   Set to `0` to disable weighted eviction. A positive value requires
 *   `sizeCalculation`.
 * @property {function} [sizeCalculation] - Returns the finite, non-negative
 *   weight for a value and key. Units are application-defined and must be
 *   consistent within the cache.
 * @property {number} [ttl=300000] - Time-to-live in milliseconds for cache
 *   entries. After this duration, entries are considered expired and removed
 *   lazily on access or proactively via {@link MemoryCache.prune}.
 *   Set to `0` to disable expiration.
 * @property {CacheHooks<T>} [hooks] - Optional lifecycle hooks for observing
 *   cache events such as hits, misses, evictions, and deletions.
 *
 * @example
 * ```typescript
 * const options: CacheOptions<string> = {
 *     maxSize: 0,
 *     maxWeight: 10_000,
 *     sizeCalculation: (value) => value.length,
 *     ttl: 60_000, // 1 minute
 *     hooks: { onEvict: (ctx) => console.log(`Evicted ${ctx.key}`) }
 * }
 * const cache = new MemoryCache<string>(options)
 * ```
 */
export type CacheOptions<T = unknown> = {
    maxSize?: number
    maxWeight?: number
    // trunk-ignore(eslint/no-unused-vars)
    sizeCalculation?: (value: T, key: string) => number
    ttl?: number // milliseconds
    hooks?: CacheHooks<T>
}

/**
 * Configuration options for the {@link cached} method decorator.
 * Extends {@link CacheOptions} with decorator-specific key generation options.
 *
 * @template T - The return type of the decorated method (defaults to `unknown`).
 * @property {function} [keyGenerator] - Custom function that receives the
 *   method's arguments array and returns a cache key string. When provided,
 *   this takes precedence over `hashKeys`.
 * @property {boolean} [hashKeys=false] - When `true`, the decorator serialises
 *   the arguments via `JSON.stringify` and produces a 32-bit FNV-1a hash for a
 *   shorter, fixed-length cache key. Ignored when `keyGenerator` is set.
 *
 *   **Collision risk:** A 32-bit hash has ~50 % collision probability around
 *   ~77 k unique keys (birthday bound). For high-cardinality caches, prefer a
 *   custom `keyGenerator` or leave `hashKeys` disabled to avoid collisions.
 * @property {CachedScope} [scope='instance'] - Where the method's cache lives.
 *   `'instance'` keeps one cache per `this` value (per instance, or per class
 *   constructor for static methods), released when that object is garbage
 *   collected. `'class'` keeps one cache shared by every caller, which was the
 *   v1 behaviour. Under `'instance'`, `maxSize`, `maxWeight`, and `ttl` apply
 *   to each instance's cache separately.
 * @property {string} [name] - The name {@link cacheOf} looks the method up by
 *   when called with a string. Defaults to the decorated method's name. Must be
 *   unique among `@cached` methods on the same class.
 *
 * @example
 * ```typescript
 * // Custom key generation
 * @cached<User>({ keyGenerator: (args) => `user-${args[0]}` })
 * async getUser(id: number): Promise<User> { ... }
 *
 * // Hashed keys for large argument objects
 * @cached<string>({ hashKeys: true, ttl: 30_000 })
 * process(data: LargeObject): string { ... }
 *
 * // One cache shared by every instance (v1 behaviour)
 * @cached<Config>({ scope: 'class', ttl: 60_000 })
 * loadConfig(env: string): Config { ... }
 * ```
 */
export type CachedDecoratorOptions<T = unknown> = CacheOptions<T> & {
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    keyGenerator?: (_args: any[]) => string
    hashKeys?: boolean
    scope?: CachedScope
    name?: string
}

/**
 * Statistics about cache usage and performance.
 *
 * @property {number} hits - Number of successful cache retrievals.
 * @property {number} misses - Number of cache misses (key not found or expired).
 * @property {number} evictions - Number of entries removed due to entry-count or weight limits.
 * @property {number} expirations - Number of entries removed due to TTL expiration.
 * @property {number} size - Current number of non-expired entries in the cache.
 * @property {number} weight - Current aggregate weight of non-expired entries.
 *
 * @example
 * ```typescript
 * // Typical stats object
 * const stats: CacheStats = {
 *     hits: 42,
 *     misses: 7,
 *     evictions: 3,
 *     expirations: 12,
 *     size: 85,
 *     weight: 8192
 * }
 * ```
 */
export type CacheStats = {
    hits: number
    misses: number
    evictions: number
    expirations: number
    size: number
    weight: number
}

/**
 * Error thrown when cache configuration is invalid.
 *
 * @extends Error
 *
 * @example
 * ```typescript
 * try {
 *     new MemoryCache({ maxSize: -1 })
 * } catch (err) {
 *     console.log(err instanceof CacheConfigError) // true
 *     console.log(err.message) // 'maxSize must be a non-negative number'
 * }
 * ```
 */
export class CacheConfigError extends Error {
    /**
     * @param {string} message - Human-readable description of the configuration error.
     */
    constructor(message: string) {
        super(message)
        this.name = 'CacheConfigError'
        Object.setPrototypeOf(this, CacheConfigError.prototype)
    }
}

/**
 * Internal representation of a cached entry with its metadata.
 *
 * @interface CacheEntry
 * @template T - The type of value being cached
 * @property {T} value - The actual cached value
 * @property {number} timestamp - Unix timestamp when the entry was created
 * @property {number} weight - User-defined entry weight, or `0` when weighted mode is disabled
 */
type CacheEntry<T> = {
    value: T
    timestamp: number
    weight: number
}

type CacheReadSource = 'get' | 'has'

type CacheReadResult<T> =
    | { found: true; value: T | undefined }
    | { found: false; reason: 'not_found' | 'expired' }

/**
 * Sentinel value stored in place of a cached `undefined`.
 * Allows the cache to distinguish "no entry" from "entry whose value is undefined".
 */
const CACHED_UNDEFINED = Symbol('CACHED_UNDEFINED')

/**
 * Sentinel value stored in place of a cached `null`.
 * Allows the cache to distinguish "no entry" from "entry whose value is null".
 */
const CACHED_NULL = Symbol('CACHED_NULL')

function isPromiseLike<T>(value: T | PromiseLike<T>): value is PromiseLike<T> {
    return (
        typeof value === 'object' &&
        value !== null &&
        'then' in value &&
        typeof value.then === 'function'
    )
}

/**
 * Generic in-memory cache implementation with TTL and LRU (Least Recently Used) eviction.
 * Provides efficient caching for any type of data with automatic cleanup
 * of expired or excess entries. When the cache reaches its entry-count or
 * aggregate-weight limit, least recently accessed entries are evicted to make room.
 *
 * @class MemoryCache
 * @template T - The type of values being cached
 *
 * @example
 * ```typescript
 * // Create a cache for string values
 * const cache = new MemoryCache<string>({
 *     maxSize: 100,
 *     ttl: 5 * 60 * 1000 // 5 minutes
 * });
 *
 * // Store and retrieve values
 * cache.set('key', 'value');
 * const value = cache.get('key');
 * ```
 */
export class MemoryCache<T> {
    /** Internal store mapping keys to their cached entries with metadata. */
    private cache: Map<string, CacheEntry<T | typeof CACHED_UNDEFINED | typeof CACHED_NULL>> =
        new Map()

    /** Tracks in-flight fetcher promises for the single-flight pattern in {@link getOrSet}. */
    private inFlight: Map<string, Promise<T>> = new Map()

    /** Maximum number of entries before LRU eviction kicks in. `0` means unlimited. */
    private maxSize: number

    /** Maximum aggregate user-defined weight. `0` means weighted eviction is disabled. */
    private maxWeight: number

    /** Calculates a value's application-defined weight when weighted mode is enabled. */
    // trunk-ignore(eslint/no-unused-vars)
    private sizeCalculation?: (value: T, key: string) => number

    /** Current aggregate weight of all cached entries. */
    private totalWeight = 0

    /** Time-to-live in milliseconds. `0` means entries never expire. */
    private ttl: number

    /** User-supplied lifecycle hooks. */
    private hooks: CacheHooks<T>

    /** Running counters for cache performance metrics. */
    private stats: Omit<CacheStats, 'size' | 'weight'> = {
        hits: 0,
        misses: 0,
        evictions: 0,
        expirations: 0
    }

    /** FIFO queue ordered by insertion timestamp for O(k) pruning. */
    private expirationQueue: Array<{ key: string; timestamp: number }> = []

    /** Prevents queuing duplicate compaction microtasks. */
    private compactionScheduled = false

    /**
     * Creates a new MemoryCache instance.
     *
     * @param {CacheOptions<T>} options - Configuration options for the cache.
     * @param {number} [options.maxSize=100] - Maximum number of entries (default: 100).
     * @param {number} [options.maxWeight=0] - Maximum aggregate user-defined weight.
     * @param {function} [options.sizeCalculation] - Calculates each entry's weight.
     * @param {number} [options.ttl=300000] - Time-to-live in milliseconds (default: 5 minutes).
     * @param {CacheHooks<T>} [options.hooks] - Optional lifecycle hooks.
     * @throws {CacheConfigError} If an option is invalid or weighted mode has no calculator.
     *
     * @example
     * ```typescript
     * // Throws CacheConfigError: maxSize must be a non-negative number
     * new MemoryCache({ maxSize: -1 })
     * ```
     */
    constructor(options: CacheOptions<T> = {}) {
        const maxSize = options.maxSize ?? 100
        const maxWeight = options.maxWeight ?? 0
        const ttl = options.ttl ?? 5 * 60 * 1000 // 5 minutes default

        if (maxSize < 0) {
            throw new CacheConfigError('maxSize must be a non-negative number')
        }
        if (ttl < 0) {
            throw new CacheConfigError('ttl must be a non-negative number')
        }
        if (maxWeight < 0 || Number.isNaN(maxWeight)) {
            throw new CacheConfigError('maxWeight must be a non-negative number')
        }
        if (maxWeight > 0 && !options.sizeCalculation) {
            throw new CacheConfigError(
                'sizeCalculation is required when maxWeight is greater than 0'
            )
        }

        this.maxSize = maxSize
        this.maxWeight = maxWeight
        this.sizeCalculation = options.sizeCalculation
        this.ttl = ttl
        this.hooks = options.hooks ?? {}
    }

    /**
     * Safely calls a hook function, catching any errors to prevent cache
     * corruption.
     *
     * @template C - The context type for the hook callback.
     * @param {((context: C) => void) | undefined} hook - The hook function to
     *   invoke, or `undefined` if no hook is registered.
     * @param {C} context - The context object passed to the hook.
     * @returns {void}
     */
    // trunk-ignore(eslint/no-unused-vars)
    private callHook<C>(hook: ((context: C) => void) | undefined, context: C): void {
        if (!hook) return
        try {
            hook(context)
        } catch {
            /* silent - hooks should not affect cache operation */
        }
    }

    /**
     * Unwraps a stored value, converting sentinel symbols back to their
     * original `undefined` or `null` form.
     *
     * @param {T | typeof CACHED_UNDEFINED | typeof CACHED_NULL} storedValue -
     *   The raw value from the internal cache map.
     * @returns {T | undefined} The original value the caller stored, with
     *   sentinels replaced by `undefined` or `null`.
     */
    private unwrapValue(
        storedValue: T | typeof CACHED_UNDEFINED | typeof CACHED_NULL
    ): T | undefined {
        if (storedValue === CACHED_UNDEFINED) return undefined
        if (storedValue === CACHED_NULL) return null as T
        return storedValue as T
    }

    /**
     * Removes an entry and updates aggregate weight without emitting hooks or
     * statistics. Every internal removal path must use this primitive so weight
     * accounting cannot drift.
     */
    private removeEntry(
        key: string
    ): CacheEntry<T | typeof CACHED_UNDEFINED | typeof CACHED_NULL> | undefined {
        const entry = this.cache.get(key)
        if (!entry || !this.cache.delete(key)) return undefined

        this.totalWeight -= entry.weight
        if (this.cache.size === 0) {
            this.totalWeight = 0
        }
        return entry
    }

    /** Removes one entry as a normal capacity eviction. */
    private evictEntry(key: string): boolean {
        const entry = this.removeEntry(key)
        if (!entry) return false

        this.stats.evictions++
        this.callHook(this.hooks.onEvict, { key, value: this.unwrapValue(entry.value) })
        return true
    }

    /** Returns whether inserting or replacing an entry would exceed an active limit. */
    private exceedsCapacity(candidateWeight: number, existingWeight?: number): boolean {
        const projectedSize = this.cache.size + (existingWeight === undefined ? 1 : 0)
        const projectedWeight = this.totalWeight - (existingWeight ?? 0) + candidateWeight
        return (
            (this.maxSize > 0 && projectedSize > this.maxSize) ||
            (this.maxWeight > 0 && projectedWeight > this.maxWeight)
        )
    }

    /**
     * Internal cache read primitive used by public lookup APIs. It handles
     * sentinel unwrapping, lazy expiration cleanup, optional LRU promotion,
     * and optional stats/hook emission from a single Map lookup.
     */
    private read(key: string, source: CacheReadSource, trackAccess: boolean): CacheReadResult<T> {
        const entry = this.cache.get(key)
        if (!entry) {
            if (trackAccess) {
                this.stats.misses++
                this.callHook(this.hooks.onMiss, { key, reason: 'not_found' })
            }
            return { found: false, reason: 'not_found' }
        }

        if (this.ttl > 0 && Date.now() - entry.timestamp > this.ttl) {
            const expiredValue = this.unwrapValue(entry.value)
            this.removeEntry(key)
            this.stats.expirations++
            this.callHook(this.hooks.onExpire, { key, value: expiredValue, source })
            if (trackAccess) {
                this.stats.misses++
                this.callHook(this.hooks.onMiss, { key, reason: 'expired' })
            }
            return { found: false, reason: 'expired' }
        }

        if (trackAccess) {
            // Move entry to end of Map for LRU ordering (most recently used).
            this.cache.delete(key)
            this.cache.set(key, entry)

            this.stats.hits++
        }

        const value = this.unwrapValue(entry.value)
        if (trackAccess) {
            this.callHook(this.hooks.onHit, { key, value })
        }

        return { found: true, value }
    }

    /**
     * Retrieves a value from the cache if it exists and hasn't expired.
     * Accessing an entry moves it to the most-recently-used position (LRU behavior).
     *
     * @param {string} key - The key to look up
     * @returns {T | undefined} The cached value if found and valid, undefined otherwise
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<number>();
     * cache.set('counter', 42);
     * const value = cache.get('counter'); // Returns 42
     * const missing = cache.get('nonexistent'); // Returns undefined
     * ```
     */
    get(key: string): T | undefined {
        const result = this.read(key, 'get', true)
        return result.found ? result.value : undefined
    }

    /**
     * Gets a value from cache, or fetches and caches it if not present.
     * Implements the single-flight pattern to prevent thundering herd: if
     * multiple callers request the same key concurrently, only one fetch
     * executes and the rest share the same `Promise`.
     *
     * @param {string} key - The key to look up or store.
     * @param {() => T | Promise<T>} fetcher - Function that returns the value
     *   to cache. Called at most once per cache miss per key.
     * @returns {Promise<T>} Resolves to the cached value (on hit) or the
     *   fetcher result (on miss). Concurrent callers for the same key receive
     *   the same `Promise` instance.
     *
     * @example
     * ```typescript
     * const user = await cache.getOrSet('user:123', async () => {
     *     return await fetchUserFromDB(123)
     * })
     * ```
     *
     * @example
     * ```typescript
     * // Thundering herd prevention — only one fetch executes
     * const [a, b] = await Promise.all([
     *     cache.getOrSet('key', expensiveFetch),
     *     cache.getOrSet('key', expensiveFetch)
     * ])
     * // expensiveFetch was called only once; a === b
     * ```
     */
    async getOrSet(key: string, fetcher: () => T | Promise<T>): Promise<T> {
        // 1. Check in-flight (join existing fetch)
        const existing = this.inFlight.get(key)
        if (existing) return existing

        // 2. Check cache (calls onHit if found)
        const cached = this.read(key, 'get', true)
        if (cached.found) {
            return cached.value as T
        }

        // 3. Create fetch promise with single-flight
        const fetchPromise = (async () => {
            try {
                const value = await fetcher()
                this.set(key, value)
                return value
            } finally {
                this.inFlight.delete(key)
            }
        })()

        this.inFlight.set(key, fetchPromise)
        return fetchPromise
    }

    /**
     * Checks if a key exists in the cache (regardless of its value).
     * This is useful for distinguishing between cache misses and cached
     * `undefined` values.
     *
     * @param {string} key - The key to check.
     * @returns {boolean} `true` if the key exists in cache and hasn't expired,
     *   `false` otherwise.
     *
     * @example
     * ```typescript
     * cache.set('nullable', undefined)
     * cache.has('nullable')   // true  — entry exists
     * cache.get('nullable')   // undefined
     * cache.has('nonexistent') // false — no entry
     * ```
     */
    has(key: string): boolean {
        return this.read(key, 'has', false).found
    }

    /**
     * Stores a value in the cache. The configured calculator runs once before
     * mutation. Expired entries are pruned and LRU entries are evicted until
     * both entry-count and aggregate-weight limits can accept the value. Setting
     * a value (new or update) moves the entry to the most-recently-used position.
     *
     * @param {string} key - The key under which to store the value
     * @param {T} value - The value to cache
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('greeting', 'Hello, World!');
     * ```
     */
    set(key: string, value: T): void {
        let candidateWeight = 0
        if (this.maxWeight > 0) {
            candidateWeight = this.sizeCalculation!(value, key)
            if (!Number.isFinite(candidateWeight) || candidateWeight < 0) {
                throw new RangeError('sizeCalculation must return a finite, non-negative number')
            }
        }

        const entryAtStart = this.cache.get(key)

        // Values heavier than the whole cache are returned by callers such as
        // getOrSet, but are never cached. Replacements remove stale old data.
        if (this.maxWeight > 0 && candidateWeight > this.maxWeight) {
            if (entryAtStart) this.evictEntry(key)
            return
        }

        if (this.exceedsCapacity(candidateWeight, entryAtStart?.weight)) {
            this.prune()
        }

        let existingEntry = this.cache.get(key)
        while (this.exceedsCapacity(candidateWeight, existingEntry?.weight)) {
            let evictionKey: string | undefined
            for (const currentKey of this.cache.keys()) {
                if (currentKey !== key) {
                    evictionKey = currentKey
                    break
                }
            }
            if (evictionKey === undefined || !this.evictEntry(evictionKey)) break
            existingEntry = this.cache.get(key)
        }

        const isUpdate = existingEntry !== undefined
        if (isUpdate) {
            this.removeEntry(key)
        }

        // Store undefined/null values as sentinels to distinguish from cache misses
        let valueToStore: T | typeof CACHED_UNDEFINED | typeof CACHED_NULL
        if (value === undefined) {
            valueToStore = CACHED_UNDEFINED
        } else if (value === null) {
            valueToStore = CACHED_NULL
        } else {
            valueToStore = value
        }

        const timestamp = Date.now()
        this.cache.set(key, {
            value: valueToStore,
            timestamp,
            weight: candidateWeight
        })
        this.totalWeight += candidateWeight

        // Append to expiration queue (skip if TTL is disabled)
        // Coalesce with tail entry if same key — avoids duplicate entries on consecutive overwrites
        if (this.ttl > 0) {
            const queue = this.expirationQueue
            const tail = queue[queue.length - 1]
            if (tail?.key === key) {
                tail.timestamp = timestamp
            } else {
                queue.push({ key, timestamp })
            }
        }

        this.callHook(this.hooks.onSet, { key, value, isUpdate })
    }

    /**
     * Removes a specific entry from the cache.
     *
     * @param {string} key - The key of the entry to remove
     * @returns {boolean} True if an element was removed, false if the key wasn't found
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key', 'value');
     * cache.delete('key'); // Returns true
     * cache.delete('nonexistent'); // Returns false
     * ```
     */
    delete(key: string): boolean {
        const entry = this.removeEntry(key)
        if (entry) {
            const value = this.unwrapValue(entry.value)
            this.callHook(this.hooks.onDelete, { key, value, source: 'delete' })
        }
        return entry !== undefined
    }

    /**
     * Asynchronously removes a specific entry from the cache.
     *
     * @param {string} key - The key of the entry to remove.
     * @returns {Promise<boolean>} Promise resolving to `true` if an entry was
     *   removed, `false` if the key wasn't found.
     *
     * @example
     * ```typescript
     * cache.set('temp', 'data')
     * const removed = await cache.deleteAsync('temp') // true
     * ```
     */
    async deleteAsync(key: string): Promise<boolean> {
        const entry = this.removeEntry(key)
        if (entry) {
            const value = this.unwrapValue(entry.value)
            this.callHook(this.hooks.onDelete, { key, value, source: 'deleteAsync' })
        }
        return Promise.resolve(entry !== undefined)
    }

    /**
     * Removes all entries from the cache.
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key1', 'value1');
     * cache.set('key2', 'value2');
     * cache.clear(); // Removes all entries
     * ```
     */
    clear(): void {
        // Call onDelete for each entry before clearing
        for (const [key, entry] of this.cache.entries()) {
            const value = this.unwrapValue(entry.value)
            this.removeEntry(key)
            this.callHook(this.hooks.onDelete, { key, value, source: 'clear' })
        }
        this.expirationQueue = []
        this.compactionScheduled = false
    }

    /**
     * Removes all entries from the cache whose keys start with the given prefix.
     *
     * @param {string} prefix - The prefix to match against cache keys
     * @returns {number} Number of entries removed
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('user:123:name', 'John');
     * cache.set('user:123:email', 'john@example.com');
     * cache.set('post:456', 'Hello World');
     *
     * const removed = cache.deleteByPrefix('user:123:'); // Returns 2
     * ```
     */
    deleteByPrefix(prefix: string): number {
        let count = 0
        for (const [key, entry] of this.cache.entries()) {
            if (key.startsWith(prefix)) {
                const value = this.unwrapValue(entry.value)
                this.removeEntry(key)
                this.callHook(this.hooks.onDelete, { key, value, source: 'deleteByPrefix' })
                count++
            }
        }
        return count
    }

    /**
     * Removes all entries from the cache whose keys match the given wildcard pattern.
     * Supports asterisk (*) wildcards for flexible pattern matching.
     *
     * @param {string} magicString - The wildcard pattern to match against cache keys (use * for wildcards)
     * @returns {number} Number of entries removed
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('user:123:name', 'John');
     * cache.set('user:123:email', 'john@example.com');
     * cache.set('user:456:name', 'Jane');
     * cache.set('post:789', 'Hello World');
     *
     * const removed1 = cache.deleteByMagicString('user:123:*'); // Returns 2 (matches name and email)
     * const removed2 = cache.deleteByMagicString('user:*:name'); // Returns 1 (matches Jane's name)
     * const removed3 = cache.deleteByMagicString('post:*'); // Returns 1 (matches the post)
     * ```
     */
    deleteByMagicString(magicString: string): number {
        let count = 0

        // Convert wildcard pattern to regex
        const escapedPattern = magicString
            .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // Escape regex special chars except *
            .replace(/\*/g, '.*') // Convert * to .*

        const regex = new RegExp(`^${escapedPattern}$`)

        for (const [key, entry] of this.cache.entries()) {
            if (regex.test(key)) {
                const value = this.unwrapValue(entry.value)
                this.removeEntry(key)
                this.callHook(this.hooks.onDelete, { key, value, source: 'deleteByMagicString' })
                count++
            }
        }
        return count
    }

    /**
     * Returns the current number of non-expired entries in the cache.
     * Automatically prunes expired entries before counting.
     *
     * @returns {number} The number of cached entries
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key1', 'value1');
     * cache.set('key2', 'value2');
     * console.log(cache.size()); // 2
     * ```
     */
    size(): number {
        this.prune()
        return this.cache.size
    }

    /**
     * Returns an array of all keys currently in the cache.
     * Automatically prunes expired entries before returning keys.
     *
     * @returns {string[]} Array of cache keys
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('user:1', 'Alice');
     * cache.set('user:2', 'Bob');
     * console.log(cache.keys()); // ['user:1', 'user:2']
     * ```
     */
    keys(): string[] {
        this.prune()
        return Array.from(this.cache.keys())
    }

    /**
     * Returns an array of all values currently in the cache.
     * Automatically prunes expired entries before returning values.
     * Cached undefined values are returned as undefined, cached null values as null.
     *
     * @returns {(T | undefined)[]} Array of cached values
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key1', 'value1');
     * cache.set('key2', 'value2');
     * console.log(cache.values()); // ['value1', 'value2']
     * ```
     */
    values(): (T | undefined)[] {
        this.prune()
        const result: (T | undefined)[] = []
        for (const entry of this.cache.values()) {
            if (entry.value === CACHED_UNDEFINED) {
                result.push(undefined)
            } else if (entry.value === CACHED_NULL) {
                result.push(null as T)
            } else {
                result.push(entry.value as T)
            }
        }
        return result
    }

    /**
     * Returns an array of all key-value pairs currently in the cache.
     * Automatically prunes expired entries before returning entries.
     *
     * @returns {[string, T | undefined][]} Array of [key, value] tuples
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key1', 'value1');
     * cache.set('key2', 'value2');
     * console.log(cache.entries()); // [['key1', 'value1'], ['key2', 'value2']]
     * ```
     */
    entries(): [string, T | undefined][] {
        this.prune()
        const result: [string, T | undefined][] = []
        for (const [key, entry] of this.cache.entries()) {
            let value: T | undefined
            if (entry.value === CACHED_UNDEFINED) {
                value = undefined
            } else if (entry.value === CACHED_NULL) {
                value = null as T
            } else {
                value = entry.value as T
            }
            result.push([key, value])
        }
        return result
    }

    /**
     * Returns statistics about cache usage and performance.
     *
     * @returns {CacheStats} Object containing cache statistics
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.set('key', 'value');
     * cache.get('key');     // hit
     * cache.get('missing'); // miss
     * const stats = cache.getStats();
     * console.log(stats); // { hits: 1, misses: 1, evictions: 0, expirations: 0, size: 1, weight: 0 }
     * ```
     */
    getStats(): CacheStats {
        this.prune()
        return {
            hits: this.stats.hits,
            misses: this.stats.misses,
            evictions: this.stats.evictions,
            expirations: this.stats.expirations,
            size: this.cache.size,
            weight: this.totalWeight
        }
    }

    /**
     * Resets all cache statistics counters to zero.
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>();
     * cache.get('missing'); // increments misses
     * cache.resetStats();
     * const stats = cache.getStats();
     * console.log(stats.misses); // 0
     * ```
     */
    resetStats(): void {
        this.stats.hits = 0
        this.stats.misses = 0
        this.stats.evictions = 0
        this.stats.expirations = 0
    }

    /**
     * Proactively removes all expired entries from the cache.
     * This is useful for reclaiming memory when you don't want to wait for
     * lazy cleanup (which only occurs when expired entries are accessed).
     *
     * @returns {number} The number of expired entries that were removed
     *
     * @example
     * ```typescript
     * const cache = new MemoryCache<string>({ ttl: 1000 });
     * cache.set('key1', 'value1');
     * cache.set('key2', 'value2');
     * // ... time passes ...
     * const pruned = cache.prune(); // Returns number of expired entries removed
     * ```
     */
    prune(): number {
        if (this.ttl <= 0) {
            return 0
        }

        let count = 0
        const now = Date.now()
        const queue = this.expirationQueue

        // Drain expired entries from the front of the queue
        let head = 0
        while (head < queue.length && now - queue[head].timestamp > this.ttl) {
            const { key, timestamp } = queue[head]
            head++

            // Check if the cache entry still exists and matches the queued timestamp
            // (mismatched timestamps mean the key was overwritten — this is a tombstone)
            const entry = this.cache.get(key)
            if (entry && entry.timestamp === timestamp) {
                const value = this.unwrapValue(entry.value)
                this.removeEntry(key)
                this.stats.expirations++
                this.callHook(this.hooks.onExpire, { key, value, source: 'prune' })
                count++
            }
        }

        // Remove processed entries from the front (in-place to avoid allocation)
        if (head > 0) {
            queue.splice(0, head)
        }

        // Defer tombstone compaction to a microtask to keep prune() non-blocking
        if (!this.compactionScheduled && this.expirationQueue.length > 2 * this.cache.size) {
            this.compactionScheduled = true
            queueMicrotask(() => {
                this.compactionScheduled = false
                this.expirationQueue = this.expirationQueue.filter((item) => {
                    const entry = this.cache.get(item.key)
                    return entry !== undefined && entry.timestamp === item.timestamp
                })
            })
        }

        return count
    }
}

/**
 * FNV-1a 32-bit hash function.
 * Pure JS implementation — no dependencies, works in browser and Node.
 * Internal helper used by the {@link cached} decorator when `hashKeys` is enabled.
 *
 * @param {string} str - The string to hash (typically `JSON.stringify(args)`).
 * @returns {string} An 8-character hex string of the unsigned 32-bit hash.
 */
function fnv1aHash(str: string): string {
    let hash = 0x811c9dc5
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i)
        hash = Math.imul(hash, 0x01000193)
    }
    return (hash >>> 0).toString(16)
}

/**
 * Where a `@cached` method keeps its cache.
 *
 * - `'instance'` (the default): one cache per `this` value. Instance methods
 *   get one cache per object; static methods get one cache per class
 *   constructor, so a subclass calling an inherited static has its own.
 * - `'class'`: one cache shared by every caller of the method (v1 behaviour).
 *
 * @example
 * ```typescript
 * @cached<Config>({ scope: 'class' })
 * loadConfig(env: string): Config { ... }
 * ```
 */
export type CachedScope = 'instance' | 'class'

/**
 * Per-owner runtime state behind one decorated method: the cache itself, the
 * pending async calls by key, and the keys whose cached value came from an
 * async call (so hits are returned wrapped in a promise).
 *
 * @template V - The cached value type.
 */
type CachedState<V> = {
    cache: MemoryCache<V>
    inFlight: Map<string, Promise<V>>
    asyncKeys: Set<string>
}

/** Links a decorated method to its state lookup and key builder. */
type CachedBinding = {
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    stateFor: (_owner: unknown) => CachedState<any>
    // trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
    keyFor: (_args: any[]) => string
}

// trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
type AnyMethod = (..._args: any[]) => any

/**
 * Handle returned by {@link cacheOf} for one `@cached` method on one owner.
 * Every method takes the decorated method's own arguments and turns them into
 * the cache key the decorator uses.
 *
 * @template T - The cached value type (the awaited return type of the method).
 * @template A - The method's parameter tuple.
 * @property {MemoryCache<T>} cache - The underlying {@link MemoryCache} for
 *   that instance, or the shared one under `scope: 'class'`. Deleting through
 *   it directly does not discard an in-flight call; prefer `delete`/`clear`.
 * @property {function} key - Returns the cache key string the decorator uses
 *   for the given arguments.
 * @property {function} has - Returns `true` if a live entry exists for the
 *   given arguments. Does not call the method.
 * @property {function} delete - Removes the entry for the given arguments and
 *   discards any in-flight call for them, so its result is not written to the
 *   cache. Returns `true` if either an entry or an in-flight call existed.
 * @property {function} clear - Removes every entry and discards every
 *   in-flight call in that instance's cache of this method.
 *
 * @example
 * ```typescript
 * const handle = cacheOf(service, service.getUser)
 * handle.has('42')    // true after service.getUser('42')
 * handle.delete('42') // true; next call recomputes
 * ```
 */
// trunk-ignore(eslint/@typescript-eslint/no-explicit-any)
export type CachedMethodHandle<T, A extends unknown[] = any[]> = {
    readonly cache: MemoryCache<T>
    key: (..._args: A) => string
    has: (..._args: A) => boolean
    delete: (..._args: A) => boolean
    clear: () => void
}

/** Decorated wrapper function → its binding, for `cacheOf(obj, obj.method)`. */
const bindingsByMethod = new WeakMap<object, CachedBinding>()
/** Decoration target (prototype or constructor) → bindings by resolved name. */
const bindingsByName = new WeakMap<object, Map<string, CachedBinding>>()

/**
 * Reports whether a value can be used as a `WeakMap` key, i.e. whether it is a
 * non-null object or a function. Used to decide whether a call's `this` can
 * own per-instance state and to bound the prototype walk.
 *
 * @param {unknown} value - The value to test.
 * @returns {boolean} `true` for non-null objects and functions.
 */
const isWeakKey = (value: unknown): value is object =>
    (typeof value === 'object' && value !== null) || typeof value === 'function'

/**
 * Finds the binding registered under `name` by walking from `owner` up its
 * prototype chain. Instance methods are registered on the class prototype,
 * static methods on the constructor, so this finds both, as well as methods
 * inherited from a superclass.
 *
 * @param {unknown} owner - The instance or class to start the search from.
 * @param {string} name - The resolved `@cached` name (method name or `name`
 *   option).
 * @returns {CachedBinding | undefined} The nearest matching binding, or
 *   `undefined` if none is registered on the chain.
 */
const findBindingByName = (owner: unknown, name: string): CachedBinding | undefined => {
    let current: unknown = owner
    while (isWeakKey(current)) {
        const binding = bindingsByName.get(current)?.get(name)
        if (binding) return binding
        current = Object.getPrototypeOf(current)
    }
    return undefined
}

/** Call signatures of {@link cacheOf}: typed by method reference, or by name. */
type CacheOf = {
    <F extends AnyMethod>(
        _instance: object,
        _method: F
    ): CachedMethodHandle<Awaited<ReturnType<F>>, Parameters<F>>
    <T = unknown>(_instance: object, _name: string): CachedMethodHandle<T>
}

/**
 * Returns a handle to the cache a `@cached` method keeps for `instance`, so
 * other code (typically a write method) can inspect or invalidate entries by
 * the method's own arguments.
 *
 * Pass the method itself (`cacheOf(this, this.getUser)`) to get handle
 * arguments typed from the method's parameters, or pass a string to look the
 * method up by its name (or its `name` option), walking the prototype chain so
 * instance, static, and inherited methods are found. For static methods pass
 * the class as `instance`.
 *
 * Under the default `'instance'` scope the handle addresses only that
 * instance's cache (creating it if the method has not been called yet); under
 * `scope: 'class'` it addresses the one shared cache.
 *
 * @param {object} instance - The object whose cache to address: the instance
 *   for instance methods, the class constructor for static methods.
 * @param {function | string} method - The decorated method, or its resolved
 *   `@cached` name.
 * @returns {CachedMethodHandle} A handle with `cache`, `key`, `has`, `delete`,
 *   and `clear`.
 * @throws {TypeError} If `method` is a function that is not a `@cached`
 *   method, or a name with no `@cached` method registered on the prototype
 *   chain of `instance`.
 *
 * @example
 * ```typescript
 * class UserService {
 *     @cached<User>({ ttl: 60_000 })
 *     async getUser(id: string): Promise<User> {
 *         return await db.users.find(id)
 *     }
 *
 *     async changeUser(id: string, patch: Partial<User>): Promise<void> {
 *         await db.users.update(id, patch)
 *         cacheOf(this, this.getUser).delete(id)
 *     }
 * }
 *
 * // By name, e.g. from outside the class
 * cacheOf<User>(service, 'getUser').clear()
 * ```
 */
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

/**
 * Cache decorator factory for method-level caching.
 * Provides a way to cache method results based on their arguments.
 * Each decorated method keeps one {@link MemoryCache} per instance by default
 * (per class constructor for static methods), and one cache shared by every
 * instance under `scope: 'class'`. Use {@link cacheOf} to reach that cache for
 * invalidation.
 *
 * Async results are single-flighted per cache: concurrent calls with the same
 * arguments share one pending promise. If {@link cacheOf}`().delete()` or
 * `clear()` discards a pending call, it still resolves for its callers but its
 * result is not written to the cache.
 *
 * @template T - The return type of the decorated method.
 * @param {CachedDecoratorOptions<T>} options - Configuration options for the
 *   cache and key generation strategy.
 * @param {function} [options.keyGenerator] - Custom function to generate cache
 *   keys from method arguments. Takes precedence over `hashKeys`.
 * @param {boolean} [options.hashKeys] - When `true`, uses FNV-1a hashing on
 *   serialised arguments for shorter, fixed-length cache keys.
 * @param {CachedScope} [options.scope='instance'] - `'instance'` keeps one
 *   cache per `this` value; `'class'` shares one cache across all callers.
 *   Calls without an object `this` (unbound calls) use the shared cache.
 * @param {string} [options.name] - Name {@link cacheOf} finds the method by.
 *   Defaults to the method name.
 * @returns {MethodDecorator} A legacy method decorator (`target, propertyKey,
 *   descriptor`) that wraps the original method with cache-lookup logic.
 * @throws {CacheConfigError} When the factory runs, if the cache options are
 *   invalid (e.g. `maxSize: -1`); and when the class is defined, if two
 *   `@cached` methods on the same class resolve to the same `name`.
 *
 * @example
 * ```typescript
 * class UserService {
 *     @cached<User>({ ttl: 60000 })
 *     async getUser(id: string): Promise<User> {
 *         // Expensive operation
 *         return await fetchUser(id);
 *     }
 *
 *     @cached<string>({ keyGenerator: (args) => args[0].id })
 *     getByUser(user: User): string {
 *         return user.name;
 *     }
 *
 *     @cached<string>({ hashKeys: true })
 *     process(data: LargeObject): string {
 *         return expensiveComputation(data);
 *     }
 *
 *     @cached<Settings>({ scope: 'class' })
 *     getSettings(): Settings {
 *         return loadSettings();
 *     }
 * }
 * ```
 */
export function cached<T>(options: CachedDecoratorOptions<T> = {}) {
    const { keyGenerator, hashKeys, scope = 'instance', name, ...cacheOptions } = options
    const userHooks = cacheOptions.hooks as CacheHooks<Awaited<T>> | undefined

    /**
     * Builds a fresh cache, in-flight map, and async-key set. The cache's
     * evict/expire/delete hooks drop the key from the other two before
     * forwarding to the user's hooks.
     *
     * @returns {CachedState<Awaited<T>>} New, empty state.
     * @throws {CacheConfigError} If the cache options are invalid.
     */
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

    /**
     * Returns the state a call on `owner` should use: the shared state under
     * `scope: 'class'` or when `owner` is not an object/function, otherwise
     * the owner's own state, created on first use.
     *
     * @param {unknown} owner - The call's `this` value (or `cacheOf`'s
     *   `instance`).
     * @returns {CachedState<Awaited<T>>} The state for that owner.
     */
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

        /**
         * Builds the cache key for a call: `<propertyKey>:<argKey>`, where
         * `argKey` comes from `keyGenerator`, the FNV-1a hash of the
         * serialised arguments, or the serialised arguments themselves.
         *
         * @param {any[]} args - The call's arguments.
         * @returns {string} The cache key.
         * @throws {Error} Whatever `keyGenerator` or `JSON.stringify` throws
         *   (e.g. for circular arguments).
         */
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
