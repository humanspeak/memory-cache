import { docsKitRehypePlugins } from '@humanspeak/docs-kit/mdsvex'
import { docsKitVitePlugins } from '@humanspeak/docs-kit/vite'
import { svelteMotionOptimize } from '@humanspeak/svelte-motion/vite'
import adapter from '@sveltejs/adapter-cloudflare'
import { sveltekit } from '@sveltejs/kit/vite'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { mdsvex } from 'mdsvex'
import { createHighlighter } from 'shiki'
import { defineConfig } from 'vite'

import { competitors, ours } from './src/lib/compare-data'
import { docsConfig } from './src/lib/docs-config'

// IndexNow key for memory.svelte.page — must match the key file at
// docs/static/<key>.txt so search engines can verify ownership.
const indexNowKey = 'cbe16057-131f-41ee-ae1c-15bdf06578c8'

// Create highlighter instance
const highlighter = await createHighlighter({
    themes: ['github-light', 'one-dark-pro'],
    langs: ['javascript', 'typescript', 'html', 'css', 'json', 'bash', 'shell']
})

export default defineConfig({
    plugins: [
        ...docsKitVitePlugins({
            config: docsConfig,
            comparisons: { ours, competitors },
            sitemap: {
                extraPages: competitors.map((competitor) => ({
                    route: `/compare/${competitor.slug}`,
                    source: 'src/lib/compare-data.ts'
                }))
            },
            exampleMirrors: {
                sourceBaseUrl: 'https://github.com/humanspeak/memory-cache/blob/main/docs'
            },
            blogMirrors: false,
            llms: {
                prepend: 'static/llms-prepend.md',
                append: 'static/llms-append.md',
                fullOptions: {
                    pkgName: docsConfig.npmPackage
                }
            },
            socialCards: {
                extraPages: [
                    {
                        ogSlug: 'compare',
                        ogTitle: 'Compare',
                        ogTagline:
                            'Honest, side-by-side comparisons against the caching libraries you’d consider instead.',
                        ogFeatures: [
                            'All Comparisons',
                            'Feature Matrices',
                            'Pros & Cons',
                            'Honest Verdicts'
                        ]
                    },
                    ...competitors.map((c) => ({
                        ogSlug: `compare-${c.slug}`,
                        ogTitle: `vs ${c.name}`,
                        ogTagline: c.tagline,
                        ogFeatures: [
                            'Feature Comparison',
                            'Pros & Cons',
                            'Honest Verdict',
                            'Migration Notes'
                        ]
                    }))
                ]
            },
            indexNow: {
                key: indexNowKey,
                productionMode: 'indexnow',
                failOnError: false
            }
        }),
        svelteMotionOptimize(),
        tailwindcss(),
        sveltekit({
            preprocess: [
                vitePreprocess(),
                mdsvex({
                    rehypePlugins: [...docsKitRehypePlugins],
                    extensions: ['.md', '.svx'],
                    highlight: {
                        highlighter: async (code, lang) => {
                            lang ??= 'text'
                            const lightHtml = highlighter.codeToHtml(code, {
                                lang,
                                theme: 'github-light'
                            })
                            const darkHtml = highlighter.codeToHtml(code, {
                                lang,
                                theme: 'one-dark-pro'
                            })

                            const combinedHtml = `
                        <div class="shiki-container">
                            <div class="shiki-light">${lightHtml}</div>
                            <div class="shiki-dark">${darkHtml}</div>
                        </div>
                    `

                            return `{@html ${JSON.stringify(combinedHtml)}}`
                        }
                    }
                })
            ],
            extensions: ['.svelte', '.svx'],
            adapter: adapter(),
            csp: {
                mode: 'hash',
                directives: {
                    'default-src': ['self'],
                    'script-src': [
                        'self',
                        'https://analytics.ahrefs.com',
                        'https://j.svelte.page',
                        'unsafe-inline'
                    ],
                    'style-src': ['self', 'unsafe-inline'],
                    'img-src': ['self', 'data:'],
                    'font-src': ['self'],
                    'connect-src': [
                        'self',
                        'https://analytics.ahrefs.com',
                        'https://j.svelte.page'
                    ],
                    'object-src': ['none'],
                    'base-uri': ['self'],
                    'form-action': ['self'],
                    'frame-ancestors': ['none']
                }
            }
        })
    ],
    optimizeDeps: {
        exclude: [
            '@humanspeak/docs-kit',
            '@humanspeak/svelte-motion',
            '@humanspeak/svelte-satori-fix',
            '@resvg/resvg-js',
            'satori',
            'satori-html'
        ]
    },
    server: {
        port: 8288
    }
})
