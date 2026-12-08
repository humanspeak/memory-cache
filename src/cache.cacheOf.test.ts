import { describe, expect, it, vi } from 'vitest'
import { CacheConfigError, cached, cacheOf } from './cache.js'

/**
 * Creates a promise together with the function that resolves it, so tests can
 * decide exactly when an async cached call completes.
 *
 * @template T - The resolved value type.
 * @returns {{ promise: Promise<T>, resolve: (value: T) => void }} The pending
 *   promise and its resolver.
 */
const deferred = <T>() => {
    let resolve!: (value: T) => void
    const promise = new Promise<T>((r) => {
        resolve = r
    })
    return { promise, resolve }
}

describe('cacheOf and per-instance @cached', () => {
    // ==========================================
    // SCOPE
    // ==========================================
    describe('Scope', () => {
        it('should isolate instances by default', () => {
            class Service {
                constructor(public tenant: string) {}

                @cached<string>()
                getValue(id: string): string {
                    return `${this.tenant}:${id}`
                }
            }

            const a = new Service('a')
            const b = new Service('b')

            expect(a.getValue('1')).toBe('a:1')
            expect(b.getValue('1')).toBe('b:1')
        })

        it('should not count a hit in one instance as a hit in another', () => {
            class Service {
                callCount = 0

                @cached<string>()
                getValue(id: string): string {
                    this.callCount++
                    return `value-${id}`
                }
            }

            const a = new Service()
            const b = new Service()

            a.getValue('1')
            a.getValue('1')
            b.getValue('1')

            expect(a.callCount).toBe(1)
            expect(b.callCount).toBe(1)
        })

        it("should share entries and the cache across instances with scope: 'class'", () => {
            class Service {
                static callCount = 0

                @cached<string>({ scope: 'class' })
                getValue(id: string): string {
                    Service.callCount++
                    return `value-${id}`
                }
            }

            const a = new Service()
            const b = new Service()

            a.getValue('1')
            b.getValue('1')

            expect(Service.callCount).toBe(1)
            expect(cacheOf(a, a.getValue).cache).toBe(cacheOf(b, b.getValue).cache)
        })

        it('should give each instance its own cache under the default scope', () => {
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    return id
                }
            }

            const a = new Service()
            const b = new Service()

            expect(cacheOf(a, a.getValue).cache).not.toBe(cacheOf(b, b.getValue).cache)
        })

        it('should cache static methods on the class and give a subclass its own cache', () => {
            class Base {
                static callCount = 0

                @cached<string>()
                static lookup(id: string): string {
                    Base.callCount++
                    return `value-${id}`
                }
            }
            class Child extends Base {}

            Base.lookup('1')
            expect(cacheOf(Base, Base.lookup).has('1')).toBe(true)
            expect(cacheOf(Child, Child.lookup).has('1')).toBe(false)

            Child.lookup('1')
            expect(Base.callCount).toBe(2)
            expect(cacheOf(Child, Child.lookup).has('1')).toBe(true)
            expect(cacheOf(Base, Base.lookup).cache).not.toBe(cacheOf(Child, Child.lookup).cache)
        })

        it('should not throw on an unbound call and cache it on the second call', () => {
            let callCount = 0
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    callCount++
                    return `value-${id}`
                }
            }

            const svc = new Service()
            const f = svc.getValue

            expect(f('x')).toBe('value-x')
            expect(f('x')).toBe('value-x')
            expect(callCount).toBe(1)
        })

        it('should still throw CacheConfigError for invalid options when the factory runs', () => {
            expect(() => cached({ maxSize: -1 })).toThrow(CacheConfigError)
        })
    })

    // ==========================================
    // cacheOf BY METHOD REFERENCE
    // ==========================================
    describe('cacheOf by method reference', () => {
        it('should delete an entry, return true then false, and recompute next call', () => {
            class Service {
                callCount = 0

                @cached<string>()
                getValue(id: string): string {
                    this.callCount++
                    return `value-${id}`
                }
            }

            const svc = new Service()
            svc.getValue('1')

            const handle = cacheOf(svc, svc.getValue)
            expect(handle.delete('1')).toBe(true)
            expect(handle.delete('1')).toBe(false)

            svc.getValue('1')
            expect(svc.callCount).toBe(2)
        })

        it("should leave another instance's entry intact on delete", () => {
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    return `value-${id}`
                }
            }

            const a = new Service()
            const b = new Service()
            a.getValue('1')
            b.getValue('1')

            cacheOf(a, a.getValue).delete('1')

            expect(cacheOf(a, a.getValue).has('1')).toBe(false)
            expect(cacheOf(b, b.getValue).has('1')).toBe(true)
        })

        it('should report presence with has() without calling the method', () => {
            class Service {
                callCount = 0

                @cached<string>()
                getValue(id: string): string {
                    this.callCount++
                    return `value-${id}`
                }
            }

            const svc = new Service()
            const handle = cacheOf(svc, svc.getValue)

            expect(handle.has('1')).toBe(false)
            svc.getValue('1')
            expect(handle.has('1')).toBe(true)
            expect(handle.has('2')).toBe(false)
            expect(svc.callCount).toBe(1)
        })

        it('should build the same key the decorator uses', () => {
            class Service {
                @cached<string>()
                plain(id: string): string {
                    return id
                }

                @cached<string>({ keyGenerator: (args) => `user-${args[0]}` })
                custom(id: string): string {
                    return id
                }

                @cached<string>({ hashKeys: true })
                hashed(id: string): string {
                    return id
                }
            }

            const svc = new Service()

            expect(cacheOf(svc, svc.plain).key('arg')).toBe('plain:["arg"]')
            expect(cacheOf(svc, svc.custom).key('arg')).toBe('custom:user-arg')

            const hashedKey = cacheOf(svc, svc.hashed).key('arg')
            expect(hashedKey).toMatch(/^hashed:[0-9a-f]{1,8}$/)
            svc.hashed('arg')
            expect(cacheOf(svc, svc.hashed).cache.has(hashedKey)).toBe(true)
        })

        it("should clear only that instance's cache for that method", () => {
            class Service {
                @cached<string>()
                getName(id: string): string {
                    return `name-${id}`
                }

                @cached<string>()
                getAge(id: string): string {
                    return `age-${id}`
                }
            }

            const a = new Service()
            const b = new Service()
            a.getName('1')
            a.getAge('1')
            b.getName('1')

            cacheOf(a, a.getName).clear()

            expect(cacheOf(a, a.getName).has('1')).toBe(false)
            expect(cacheOf(a, a.getAge).has('1')).toBe(true)
            expect(cacheOf(b, b.getName).has('1')).toBe(true)
        })

        it('should expose per-instance statistics through .cache.getStats()', () => {
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    return `value-${id}`
                }
            }

            const a = new Service()
            const b = new Service()
            a.getValue('1')
            a.getValue('1')
            a.getValue('2')
            b.getValue('1')

            expect(cacheOf(a, a.getValue).cache.getStats()).toMatchObject({
                hits: 1,
                misses: 2,
                size: 2
            })
            expect(cacheOf(b, b.getValue).cache.getStats()).toMatchObject({
                hits: 0,
                misses: 1,
                size: 1
            })
        })

        it('should throw TypeError for a function that is not a @cached method', () => {
            class Service {
                plain(id: string): string {
                    return id
                }
            }

            const svc = new Service()
            const call = () => cacheOf(svc, svc.plain)
            expect(call).toThrow(TypeError)
            expect(call).toThrow(/not a @cached method/)
        })
    })

    // ==========================================
    // cacheOf BY NAME
    // ==========================================
    describe('cacheOf by name', () => {
        it('should resolve to the same cache as the method reference form', () => {
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    return id
                }
            }

            const svc = new Service()
            expect(cacheOf<string>(svc, 'getValue').cache).toBe(cacheOf(svc, svc.getValue).cache)
        })

        it('should find a method by a custom name', () => {
            class Service {
                @cached<string>({ name: 'users' })
                getUser(id: string): string {
                    return `user-${id}`
                }
            }

            const svc = new Service()
            svc.getUser('1')

            const handle = cacheOf<string>(svc, 'users')
            expect(handle.has('1')).toBe(true)
            expect(handle.cache).toBe(cacheOf(svc, svc.getUser).cache)
        })

        it('should find an inherited method from a subclass instance', () => {
            class Base {
                @cached<string>()
                getValue(id: string): string {
                    return id
                }
            }
            class Child extends Base {}

            const child = new Child()
            child.getValue('1')

            expect(cacheOf<string>(child, 'getValue').has('1')).toBe(true)
        })

        it('should throw TypeError for an unknown name', () => {
            class Service {
                @cached<string>()
                getValue(id: string): string {
                    return id
                }
            }

            const call = () => cacheOf(new Service(), 'missing')
            expect(call).toThrow(TypeError)
            expect(call).toThrow(/no @cached method named "missing"/)
        })

        it('should throw CacheConfigError for duplicate names on one class', () => {
            expect(() => {
                class Service {
                    @cached<string>({ name: 'dup' })
                    first(id: string): string {
                        return id
                    }

                    @cached<string>({ name: 'dup' })
                    second(id: string): string {
                        return id
                    }
                }
            }).toThrow(CacheConfigError)
        })
    })

    // ==========================================
    // ASYNC AND HOOKS
    // ==========================================
    describe('Async and hooks', () => {
        it('should keep single-flight per instance', async () => {
            class Service {
                callCount = 0

                @cached<string>()
                async getValue(id: string): Promise<string> {
                    this.callCount++
                    return `value-${id}`
                }
            }

            const svc = new Service()
            const [first, second] = await Promise.all([svc.getValue('1'), svc.getValue('1')])

            expect(first).toBe('value-1')
            expect(second).toBe('value-1')
            expect(svc.callCount).toBe(1)
        })

        it('should not write a result whose in-flight call was deleted', async () => {
            const pending = deferred<string>()
            class Service {
                callCount = 0

                @cached<string>()
                getValue(id: string): Promise<string> {
                    this.callCount++
                    return this.callCount === 1 ? pending.promise : Promise.resolve(`fresh-${id}`)
                }
            }

            const svc = new Service()
            const handle = cacheOf(svc, svc.getValue)
            const inFlight = svc.getValue('1')

            expect(handle.delete('1')).toBe(true)

            pending.resolve('stale-1')
            await expect(inFlight).resolves.toBe('stale-1')
            expect(handle.has('1')).toBe(false)

            await expect(svc.getValue('1')).resolves.toBe('fresh-1')
            expect(svc.callCount).toBe(2)
            expect(handle.has('1')).toBe(true)
            await expect(svc.getValue('1')).resolves.toBe('fresh-1')
            expect(svc.callCount).toBe(2)
        })

        it('should not write a result whose in-flight call was cleared', async () => {
            const pending = deferred<string>()
            class Service {
                @cached<string>()
                getValue(_id: string): Promise<string> {
                    return pending.promise
                }
            }

            const svc = new Service()
            const handle = cacheOf(svc, svc.getValue)
            const inFlight = svc.getValue('1')

            handle.clear()

            pending.resolve('stale')
            await expect(inFlight).resolves.toBe('stale')
            expect(handle.has('1')).toBe(false)
        })

        it('should fire the onDelete hook once with the handle key', () => {
            const onDelete = vi.fn()
            class Service {
                @cached<string>({ hooks: { onDelete } })
                getValue(id: string): string {
                    return `value-${id}`
                }
            }

            const svc = new Service()
            svc.getValue('1')

            const handle = cacheOf(svc, svc.getValue)
            handle.delete('1')

            expect(onDelete).toHaveBeenCalledTimes(1)
            expect(onDelete).toHaveBeenCalledWith(
                expect.objectContaining({ key: handle.key('1'), source: 'delete' })
            )
        })
    })

    // ==========================================
    // TYPES
    // ==========================================
    describe('Types', () => {
        it('should type handle arguments from the method parameters', () => {
            class Service {
                @cached<string>()
                getUser(id: string): string {
                    return id
                }

                changeUser(): boolean {
                    // @ts-expect-error -- getUser takes a string id
                    return cacheOf(this, this.getUser).delete(42)
                }
            }

            expect(new Service().changeUser()).toBe(false)
        })
    })
})
