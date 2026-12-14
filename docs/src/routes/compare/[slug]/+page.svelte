<script lang="ts">
    import { ComparisonPageV2, type CompareSlugLoadData } from '@humanspeak/docs-kit'
    import { competitors, ours } from '#lib/compare-data.js'

    const { data }: { data: CompareSlugLoadData } = $props()
    const others = $derived(competitors.filter((c) => c.slug !== data.competitor.slug))

    const exampleBySlug: Record<string, { href: string; label: string }> = {
        'vs-node-cache': {
            href: '/examples/ttl-expiration',
            label: 'ttl expiration example'
        },
        'vs-lru-cache': {
            href: '/examples/memory-weighted-eviction',
            label: 'weighted lru eviction example'
        },
        'vs-keyv': {
            href: '/examples/cache-statistics',
            label: 'cache statistics example'
        }
    }

    const exampleCta = $derived(
        exampleBySlug[data.competitor.slug] ?? {
            href: '/examples/lru-eviction',
            label: 'lru eviction example'
        }
    )
</script>

<ComparisonPageV2
    competitor={data.competitor}
    {others}
    {ours}
    getStartedHref="/docs/getting-started"
    examplesHref={exampleCta.href}
    examplesLabel={exampleCta.label}
/>
