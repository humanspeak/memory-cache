<script lang="ts">
    import {
        CodeReferenceV2,
        ExampleV2,
        formatSheetLabel,
        getBreadcrumbContext,
        getSeoContext,
        type ExampleSection
    } from '@humanspeak/docs-kit'
    import BookOpen from '@lucide/svelte/icons/book-open'
    import Clock from '@lucide/svelte/icons/clock'
    import Hourglass from '@lucide/svelte/icons/hourglass'
    import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
    import TimerOff from '@lucide/svelte/icons/timer-off'
    import { demoCodeSample } from '#lib/demo-loaders.js'
    import TtlExpiration from '#lib/examples/ttl-expiration/demos/Default.svelte'

    const SOURCE_URL =
        'https://github.com/humanspeak/memory-cache/blob/main/docs/src/lib/examples/'

    const breadcrumbs = getBreadcrumbContext()
    const seo = getSeoContext()
    if (breadcrumbs) {
        breadcrumbs.breadcrumbs = [
            { title: 'Examples', href: '/examples' },
            { title: 'TTL Expiration' }
        ]
    }
    if (seo) {
        seo.title = 'TTL Expiration | Examples | Memory Cache'
        seo.h1 = { title: 'TTL Expiration' }
        seo.description =
            'See TTL expiration in @humanspeak/memory-cache with configurable time-to-live per entry and an interactive automatic cleanup demo for TypeScript apps.'
        seo.ogTitle = 'TTL Expiration'
        seo.ogTagline = 'Watch cache entries expire in real time'
        seo.ogFeatures = ['TTL', 'Countdowns', 'Expiration', 'Cleanup']
        seo.ogSlug = 'examples-ttl-expiration'
    }

    const sections: ExampleSection[] = [
        {
            figId: 'FIG-001',
            tag: 'EXPIRATION-WINDOW',
            title: { prefix: 'watch ttl ', accent: 'countdown', end: '.' },
            description:
                'Create short-lived entries in a `MemoryCache` and watch each key disappear when its time-to-live window closes.',
            snippet: ttlDemo,
            codeSnippet: defaultCode,
            notes: ttlNotes,
            barCells: [{ k: 'pattern', v: 'time to live' }],
            sourceUrl: `${SOURCE_URL}ttl-expiration/demos/Default.svelte`
        }
    ]
</script>

{#snippet ttlDemo()}
    <TtlExpiration />
{/snippet}

{#snippet defaultCode()}
    <CodeReferenceV2
        samples={[
            demoCodeSample(
                'ttl-expiration/demos/Default.svelte',
                'ttl-expiration-default',
                'Default.svelte'
            )
        ]}
        columns={1}
    />
{/snippet}

{#snippet ttlNotes()}
    <ul>
        <li>
            <Clock />
            <span>
                <code>ttl</code> sets the lifetime for every entry created by this
                cache instance.
            </span>
        </li>
        <li>
            <Hourglass />
            <span>
                The list is sorted by <code>remainingMs</code>, so the next key to
                expire stays at the top.
            </span>
        </li>
        <li>
            <TimerOff />
            <span>
                When an entry expires, <code>MemoryCache</code> stops returning it
                and the active list removes it on the next tick.
            </span>
        </li>
        <li>
            <RotateCcw />
            <span>
                Changing <code>ttl</code> creates a fresh cache so countdowns,
                expiration counts, and seed data stay aligned.
            </span>
        </li>
        <li>
            <BookOpen />
            <span>
                See <a
                    href="/docs/api/memory-cache"
                    class="underline decoration-border underline-offset-2 transition-colors hover:text-brand-600"
                    >MemoryCache API</a
                >
                for <code>ttl</code> and <code>prune()</code>, or the
                <a
                    href="/docs/examples/sessions"
                    class="underline decoration-border underline-offset-2 transition-colors hover:text-brand-600"
                    >Session Storage guide</a
                >.
            </span>
        </li>
    </ul>
{/snippet}

{#each sections as section, i (section.figId)}
    <ExampleV2
        figId={section.figId}
        tag={section.tag}
        title={section.title}
        description={section.description}
        mode={section.mode ?? 'live'}
        sheetLabel={formatSheetLabel(i, sections.length)}
        barCells={section.barCells}
        sourceUrl={section.sourceUrl}
        codeSnippet={section.codeSnippet}
        codeLabel="show code"
        notes={section.notes}
    >
        {@render section.snippet()}
    </ExampleV2>
{/each}
