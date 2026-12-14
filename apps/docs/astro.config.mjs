import react from '@astrojs/react'
import starlight from '@astrojs/starlight'
import tailwindcss from '@tailwindcss/vite'
import {defineConfig} from 'astro/config'
import starlightLinksValidator from 'starlight-links-validator'
import starlightLlmsTxt from 'starlight-llms-txt'
import {createStarlightTypeDocPlugin} from 'starlight-typedoc'

const [editorTypeDoc, editorTypeDocSidebar] = createStarlightTypeDocPlugin()
const [behaviorTypeDoc, behaviorTypeDocSidebar] = createStarlightTypeDocPlugin()
const [pluginsTypeDoc, pluginsTypeDocSidebar] = createStarlightTypeDocPlugin()
const [selectorsTypeDoc, selectorsTypeDocSidebar] =
  createStarlightTypeDocPlugin()
const [traversalTypeDoc, traversalTypeDocSidebar] =
  createStarlightTypeDocPlugin()
const [toolbarTypeDoc, toolbarTypeDocSidebar] = createStarlightTypeDocPlugin()
const [keyboardShortcutsTypeDoc, keyboardShortcutsTypeDocSidebar] =
  createStarlightTypeDocPlugin()
const tsconfig = '../../packages/editor/tsconfig.typedoc.json'

// https://astro.build/config
export default defineConfig({
  site: 'https://www.portabletext.org',
  redirects: {
    '/integrations/serializers/': '/rendering/',
    '/concepts/': '/editor/concepts/',
    '/concepts/portabletext/': '/editor/concepts/portabletext/',
    '/concepts/behavior/': '/editor/concepts/behavior/',
    '/guides/': '/editor/guides/',
    '/guides/custom-rendering/': '/editor/guides/custom-rendering/',
    '/guides/customize-toolbar/': '/editor/guides/customize-toolbar/',
    '/guides/create-behavior/': '/editor/guides/create-behavior/',
    '/guides/behavior-cheat-sheet/': '/editor/guides/behavior-cheat-sheet/',
    '/reference/': '/editor/reference/',
    '/reference/editor/': '/editor/reference/editor/',
    '/reference/behavior-api/': '/editor/reference/behavior-api/',
    '/reference/plugins/': '/editor/reference/plugins/',
    '/reference/selectors/': '/editor/reference/selectors/',
    '/reference/toolbar/': '/editor/reference/toolbar/',
    '/reference/keyboard-shortcuts/': '/editor/reference/keyboard-shortcuts/',
    '/editor/concepts/traversal/': '/traversal/',
    '/editor/reference/traversal/': '/traversal/reference/',
    '/getting-started/': '/introduction/',
    '/rendering/html-to-portable-text/': '/conversion/html-to-portable-text/',
    '/resources/': '/ecosystem/packages/',
    '/resources/additional-libraries/': '/ecosystem/packages/',
  },
  integrations: [
    react(),
    starlight({
      title: 'Portable Text',
      components: {
        PageTitle: './src/components/overrides/page-title.astro',
        Banner: './src/components/overrides/banner.astro',
      },
      customCss: ['./src/styles/globals.css'],
      editLink: {
        baseUrl: 'https://github.com/portabletext/editor/tree/main/apps/docs/',
      },
      head: [
        import.meta.env.PROD && {
          tag: 'script',
          attrs: {
            'src': 'https://cdn.usefathom.com/script.js',
            'data-site': 'DEFNRQRQ',
            'defer': true,
          },
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image',
            content:
              'https://cdn.sanity.io/images/3do82whm/next/af75536d90557ab2644502be89cd6635ce7afbe8-2560x1600.png?w=1200&h=630&q=80&dpi=2&fit=crop',
          },
        },
        {
          tag: 'meta',
          attrs: {
            name: 'twitter:card',
            content: 'summary_large_image',
          },
        },
        {tag: 'meta', attrs: {name: 'og:image:width', content: '1200'}},
        {tag: 'meta', attrs: {name: 'og:image:height', content: '630'}},
      ].filter(Boolean),
      social: [
        {
          href: 'https://github.com/portabletext/editor',
          icon: 'github',
          label: 'GitHub',
        },
      ],
      sidebar: [
        {slug: 'introduction'},
        {
          label: 'Rendering',
          items: [
            {slug: 'rendering', label: 'Overview'},
            {slug: 'rendering/react'},
            {slug: 'rendering/html'},
            {slug: 'rendering/vue'},
            {slug: 'rendering/svelte'},
            {slug: 'rendering/astro'},
            {slug: 'rendering/markdown'},
          ],
        },
        {
          label: 'Editor',
          items: [
            {slug: 'editor', label: 'Overview'},
            {slug: 'editor/getting-started'},
            {slug: 'editor/guides/custom-blocks'},
            {
              label: 'Concepts',
              items: [
                {slug: 'editor/concepts', label: 'Overview'},
                {slug: 'editor/concepts/portabletext'},
                {slug: 'editor/concepts/behavior'},
                {slug: 'editor/concepts/rendering'},
                {slug: 'editor/concepts/containers'},
                {slug: 'editor/concepts/clipboard'},
              ],
            },
            {
              label: 'Guides',
              items: [
                {slug: 'editor/guides', label: 'Overview'},
                {slug: 'editor/guides/custom-rendering'},
                {slug: 'editor/guides/render-lists'},
                {slug: 'editor/guides/drag-and-drop'},
                {slug: 'editor/guides/decorate-content'},
                {slug: 'editor/guides/customize-toolbar'},
                {slug: 'editor/guides/create-behavior'},
                {slug: 'editor/guides/behavior-cheat-sheet'},
                {slug: 'editor/guides/testing-behaviors'},
              ],
            },
            {
              label: 'Migrate',
              items: [
                {slug: 'editor/guides/migrate-from-v7'},
                {slug: 'editor/guides/migrate-render-props'},
              ],
            },
            {
              label: 'Reference',
              collapsed: true,
              items: [
                {
                  label: 'Editor',
                  items: [
                    {label: 'Overview', slug: 'editor/reference/editor'},
                    {...editorTypeDocSidebar, badge: 'Generated'},
                  ],
                },
                {
                  label: 'Behaviors',
                  items: [
                    {label: 'Overview', slug: 'editor/reference/behavior-api'},
                    {...behaviorTypeDocSidebar, badge: 'Generated'},
                  ],
                },
                {
                  label: 'Plugins',
                  items: [
                    {label: 'Overview', slug: 'editor/reference/plugins'},
                    {...pluginsTypeDocSidebar, badge: 'Generated'},
                  ],
                },
                {
                  label: 'Selectors',
                  items: [
                    {label: 'Overview', slug: 'editor/reference/selectors'},
                    {...selectorsTypeDocSidebar, badge: 'Generated'},
                  ],
                },
                {
                  label: 'Toolbar',
                  items: [
                    {label: 'Overview', slug: 'editor/reference/toolbar'},
                    {...toolbarTypeDocSidebar, badge: 'Generated'},
                  ],
                },
                {
                  label: 'Keyboard Shortcuts',
                  items: [
                    {
                      label: 'Overview',
                      slug: 'editor/reference/keyboard-shortcuts',
                    },
                    {...keyboardShortcutsTypeDocSidebar, badge: 'Generated'},
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Traversal',
          items: [
            {slug: 'traversal', label: 'Overview'},
            {slug: 'traversal/reference', label: 'API overview'},
            {...traversalTypeDocSidebar, badge: 'Generated'},
          ],
        },
        {
          label: 'Conversion',
          items: [
            {slug: 'conversion/html-to-portable-text'},
            {slug: 'conversion/markdown-to-portable-text'},
            {slug: 'conversion/markdown-round-tripping'},
          ],
        },
        {slug: 'why-portable-text'},
        {slug: 'specification'},
        {
          label: 'Ecosystem',
          items: [{slug: 'ecosystem/packages', label: 'All packages'}],
        },
        {
          label: 'Playground',
          link: 'https://playground.portabletext.org/',
        },
      ],
      plugins: [
        starlightLlmsTxt({
          description:
            'Portable Text is a JSON-based specification for structured block content, with an official headless React editor and serializers for React, HTML, Markdown, Vue, and Svelte.',
          // The splash page mounts a live <PortableTextEditor> React island, and
          // the plugin's container has no React renderer, so it serves the raw
          // MDX body instead of trying to render framework components to text.
          rawContent: true,
        }),
        editorTypeDoc({
          entryPoints: ['../../packages/editor/src/index.ts'],
          output: 'api/editor',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig,
        }),
        behaviorTypeDoc({
          entryPoints: ['../../packages/editor/src/behaviors/index.ts'],
          output: 'api/behaviors',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig,
        }),
        pluginsTypeDoc({
          entryPoints: ['../../packages/editor/src/plugins/index.ts'],
          output: 'api/plugins',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig,
        }),
        selectorsTypeDoc({
          entryPoints: ['../../packages/editor/src/selectors/index.ts'],
          output: 'api/selectors',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig,
        }),
        traversalTypeDoc({
          entryPoints: ['../../packages/traversal/src/index.ts'],
          output: 'api/traversal',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig: '../../packages/traversal/tsconfig.json',
        }),
        toolbarTypeDoc({
          entryPoints: ['../../packages/toolbar/src/index.ts'],
          output: 'api/toolbar',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig: '../../packages/toolbar/tsconfig.json',
        }),
        keyboardShortcutsTypeDoc({
          entryPoints: ['../../packages/keyboard-shortcuts/src/index.ts'],
          output: 'api/keyboard-shortcuts',
          typeDoc: {
            excludeReferences: true,
            skipErrorChecking: true,
          },
          sidebar: {
            collapsed: true,
          },
          tsconfig: '../../packages/keyboard-shortcuts/tsconfig.json',
        }),
        ...(process.env.CHECK_LINKS ? [starlightLinksValidator()] : []),
      ],
    }),
  ],
  vite: {plugins: [tailwindcss()]},
})
