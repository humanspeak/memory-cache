<script lang="ts">
    import { page } from '$app/state'
    import { DocsLayoutV2, PagerV2, type Breadcrumb, type PagerItem } from '@humanspeak/docs-kit'
    import favicon from '#lib/assets/logo.svg'
    import { docsConfig } from '#lib/docs-config.js'
    import { docsSections } from '#lib/docsNav.js'
    import sitemapManifest from '#lib/sitemap-manifest.json'
    import rootPkg from '../../../../package.json'

    const PKG_VERSION = rootPkg.version

    const { children, data } = $props()

    const docPagerItems: PagerItem[] = docsSections
        .flatMap((section) => section.items)
        .filter((item) => item.href.startsWith('/docs'))
        .map((item) => ({
            href: item.href,
            label: item.title
        }))

    const buildBreadcrumbs = (pathname: string): Breadcrumb[] => {
        const title = (page.data?.title as string | undefined) || 'Getting Started'
        if (pathname === '/docs/getting-started' || pathname === '/docs/getting-started/') {
            return [{ title }]
        }
        return [{ title: 'Docs', href: '/docs/getting-started' }, { title }]
    }
</script>

<DocsLayoutV2
    config={docsConfig}
    {favicon}
    sections={docsSections}
    otherProjects={data.otherProjects}
    version={PKG_VERSION}
    nav={[
        { label: 'docs', href: '/docs/getting-started' },
        { label: 'examples', href: '/examples' },
        { label: 'compare', href: '/compare' }
    ]}
    siteUrl={docsConfig.url}
    breadcrumbResolver={buildBreadcrumbs}
    defaultBreadcrumbTitle="Getting Started"
    sitemapManifest={sitemapManifest as Record<string, string>}
>
    {@render children()}
    {#snippet pager()}
        <PagerV2
            items={docPagerItems}
            counterLabel="doc"
            ariaLabel="Documentation pagination"
            wrap={false}
        />
    {/snippet}
</DocsLayoutV2>
