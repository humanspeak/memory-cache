<script lang="ts">
    import { getBreadcrumbContext, getSeoContext } from '@humanspeak/docs-kit'
    import ArrowRight from '@lucide/svelte/icons/arrow-right'
    import AtSign from '@lucide/svelte/icons/at-sign'
    import BarChart3 from '@lucide/svelte/icons/bar-chart-3'
    import Building from '@lucide/svelte/icons/building'
    import Calculator from '@lucide/svelte/icons/calculator'
    import Clock from '@lucide/svelte/icons/clock'
    import Cloud from '@lucide/svelte/icons/cloud'
    import Code from '@lucide/svelte/icons/code'
    import Database from '@lucide/svelte/icons/database'
    import Eye from '@lucide/svelte/icons/eye'
    import Gauge from '@lucide/svelte/icons/gauge'
    import HardDrive from '@lucide/svelte/icons/hard-drive'
    import Key from '@lucide/svelte/icons/key'
    import RefreshCw from '@lucide/svelte/icons/refresh-cw'
    import Shield from '@lucide/svelte/icons/shield'
    import Sliders from '@lucide/svelte/icons/sliders'
    import UserCheck from '@lucide/svelte/icons/user-check'
    import type { Component } from 'svelte'

    const breadcrumbs = getBreadcrumbContext()
    const seo = getSeoContext()
    if (breadcrumbs) {
        breadcrumbs.breadcrumbs = [
            { title: 'Docs', href: '/docs/getting-started' },
            { title: 'Examples' }
        ]
    }
    if (seo) {
        seo.title = 'Usage Examples | Memory Cache'
        seo.description =
            'Real-world usage examples for @humanspeak/memory-cache covering API caching, session storage, database queries, rate limiting, and the @cached decorator.'
    }

    const examples: {
        category: string
        items: { title: string; description: string; href: string; icon: Component }[]
    }[] = [
        {
            category: 'Basic Patterns',
            items: [
                {
                    title: 'API Response Caching',
                    description:
                        'Cache API responses to reduce network requests and improve response times.',
                    href: '/docs/examples/api-caching',
                    icon: Cloud
                },
                {
                    title: 'Session Storage',
                    description:
                        'Store user sessions with automatic expiration for secure session management.',
                    href: '/docs/examples/sessions',
                    icon: UserCheck
                },
                {
                    title: 'Configuration Cache',
                    description:
                        'Cache configuration that rarely changes for faster application startup.',
                    href: '/docs/examples/configuration',
                    icon: Sliders
                }
            ]
        },
        {
            category: 'Advanced Patterns',
            items: [
                {
                    title: 'Database Query Caching',
                    description: 'Cache expensive database queries with the @cached decorator.',
                    href: '/docs/examples/database-caching',
                    icon: Database
                },
                {
                    title: 'Computed Value Caching',
                    description: 'Cache expensive computations to avoid redundant processing.',
                    href: '/docs/examples/computed-values',
                    icon: Calculator
                },
                {
                    title: 'Multi-Tenant Invalidation',
                    description: 'Use prefix and wildcard deletion for multi-tenant applications.',
                    href: '/docs/examples/multi-tenant',
                    icon: Building
                },
                {
                    title: 'Async Fetching',
                    description: 'Handle async data fetching with automatic caching.',
                    href: '/docs/examples/async-fetching',
                    icon: RefreshCw
                },
                {
                    title: 'Async Decorator',
                    description:
                        'Use @cached for async methods with single-flight calls and retry-safe errors.',
                    href: '/docs/examples/async-decorator',
                    icon: AtSign
                }
            ]
        },
        {
            category: 'Monitoring & Operations',
            items: [
                {
                    title: 'Monitoring with Hooks',
                    description: 'Integrate with metrics and logging systems for observability.',
                    href: '/docs/examples/monitoring',
                    icon: BarChart3
                },
                {
                    title: 'Rate Limiting',
                    description: 'Implement simple rate limiting using the cache.',
                    href: '/docs/examples/rate-limiting',
                    icon: Gauge
                }
            ]
        },
        {
            category: 'Full Examples',
            items: [
                {
                    title: 'Service Class Pattern',
                    description: 'Complete service class example using the @cached decorator.',
                    href: '/docs/examples/service-class',
                    icon: Code
                }
            ]
        }
    ]

    const practices: { icon: Component; title: string; description: string }[] = [
        {
            icon: Clock,
            title: 'Choose appropriate TTLs',
            description: 'Balance freshness vs performance'
        },
        {
            icon: Key,
            title: 'Use meaningful key patterns',
            description: 'Makes debugging and invalidation easier'
        },
        {
            icon: HardDrive,
            title: 'Consider cache size',
            description: 'Monitor memory usage in production'
        },
        {
            icon: Eye,
            title: 'Use hooks for observability',
            description: 'Track hit rates and performance'
        },
        {
            icon: Shield,
            title: 'Handle cache misses',
            description: 'Always have a fallback strategy'
        }
    ]

    const quickReference = [
        {
            useCase: 'API responses',
            ttl: '1-5 minutes',
            maxSize: '500-1000',
            keyPattern: 'api:{endpoint}'
        },
        {
            useCase: 'User sessions',
            ttl: '30-60 minutes',
            maxSize: '10000+',
            keyPattern: 'session:{id}'
        },
        {
            useCase: 'Database queries',
            ttl: '30s-5 minutes',
            maxSize: '100-500',
            keyPattern: 'query:{table}:{id}'
        },
        {
            useCase: 'Computed values',
            ttl: '0 (no expiration)',
            maxSize: '1000+',
            keyPattern: 'compute:{input}'
        },
        {
            useCase: 'Rate limiting',
            ttl: '1 minute',
            maxSize: '100000+',
            keyPattern: 'ratelimit:{clientId}'
        },
        {
            useCase: 'Configuration',
            ttl: '5-10 minutes',
            maxSize: '100',
            keyPattern: 'config:{env}'
        }
    ]
</script>

<!-- Hero Section -->
<div class="not-prose mb-10">
    <h1 class="mb-3 text-4xl font-bold text-foreground">Usage Examples</h1>
    <p class="max-w-2xl text-lg text-muted-foreground">
        Explore practical examples of how to use @humanspeak/memory-cache in real-world scenarios.
    </p>
</div>

<!-- Examples Grid by Category -->
{#each examples as category, categoryIndex}
    <div class="not-prose mb-10">
        <h2 class="mb-4 text-xl font-semibold text-foreground">{category.category}</h2>
        <div class="grid gap-4 sm:grid-cols-2">
            {#each category.items as example, itemIndex}
                {@const ExampleIcon = example.icon}
                <a
                    href={example.href}
                    class="example-card group relative overflow-hidden rounded-xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:border-brand-500/50 hover:shadow-lg hover:shadow-brand-500/10"
                    style="animation-delay: {(categoryIndex * 3 + itemIndex) * 50}ms"
                >
                    <!-- Gradient overlay on hover -->
                    <div
                        class="absolute inset-0 bg-gradient-to-br from-brand-500/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    ></div>

                    <!-- Content -->
                    <div class="relative z-10">
                        <!-- Icon -->
                        <div
                            class="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-600 text-white transition-transform duration-300 group-hover:scale-110"
                        >
                            <ExampleIcon size={18} />
                        </div>

                        <h3
                            class="mb-1.5 text-lg font-semibold text-foreground transition-colors group-hover:text-brand-600"
                        >
                            {example.title}
                        </h3>

                        <p class="mb-3 line-clamp-2 text-sm text-muted-foreground">
                            {example.description}
                        </p>

                        <!-- View link -->
                        <div
                            class="flex items-center text-sm font-medium text-brand-600 group-hover:text-brand-700"
                        >
                            View Example
                            <ArrowRight
                                size={14}
                                class="ml-2 transition-transform duration-200 group-hover:translate-x-1"
                            />
                        </div>
                    </div>

                    <!-- Decorative corner -->
                    <div
                        class="absolute top-0 right-0 h-16 w-16 rounded-bl-full bg-gradient-to-bl from-brand-500/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    ></div>
                </a>
            {/each}
        </div>
    </div>
{/each}

<!-- Quick Reference Section -->
<div class="not-prose mb-10">
    <h2 class="mb-4 text-xl font-semibold text-foreground">Quick Reference</h2>
    <div class="overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-sm">
            <thead class="bg-muted/50">
                <tr>
                    <th class="px-4 py-3 text-left font-medium text-foreground">Use Case</th>
                    <th class="px-4 py-3 text-left font-medium text-foreground">Recommended TTL</th>
                    <th class="px-4 py-3 text-left font-medium text-foreground">Max Size</th>
                    <th class="px-4 py-3 text-left font-medium text-foreground">Key Pattern</th>
                </tr>
            </thead>
            <tbody class="divide-y divide-border">
                {#each quickReference as row}
                    <tr class="transition-colors hover:bg-muted/30">
                        <td class="px-4 py-3 text-foreground">{row.useCase}</td>
                        <td class="px-4 py-3 text-muted-foreground">{row.ttl}</td>
                        <td class="px-4 py-3 text-muted-foreground">{row.maxSize}</td>
                        <td class="px-4 py-3">
                            <code class="rounded bg-muted px-1.5 py-0.5 text-xs text-brand-600"
                                >{row.keyPattern}</code
                            >
                        </td>
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>
</div>

<!-- Best Practices Section -->
<div class="not-prose">
    <h2 class="mb-4 text-xl font-semibold text-foreground">Best Practices</h2>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {#each practices as practice}
            {@const PracticeIcon = practice.icon}
            <div class="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
                <div
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-500/10 text-brand-600"
                >
                    <PracticeIcon size={16} />
                </div>
                <div>
                    <h3 class="font-medium text-foreground">{practice.title}</h3>
                    <p class="text-sm text-muted-foreground">{practice.description}</p>
                </div>
            </div>
        {/each}
    </div>
</div>

<style>
    .line-clamp-2 {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    .example-card {
        animation: fadeInUp 0.5s ease-out both;
    }

    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(12px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
</style>
