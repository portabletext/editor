import {
  applyAll,
  diffMatchPatch,
  insert,
  set,
  setIfMissing,
  unset,
} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type Patch} from '../src'
import {defineBehavior, execute} from '../src/behaviors'
import {BehaviorPlugin, EventListenerPlugin} from '../src/plugins'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

describe('event.block.unset', () => {
  test('Scenario: `unset`ing block object property removes it', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'url', fields: [{name: 'href', type: 'string'}]}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    const urlBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: urlBlockKey,
        _type: 'url',
        href: 'https://www.sanity.io',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: urlBlockKey,
          _type: 'url',
          href: 'https://www.sanity.io',
        },
      ])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: urlBlockKey}],
      props: ['href'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: urlBlockKey,
          _type: 'url',
        },
      ])

      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: 'k0',
              _type: 'block',
              children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        insert(
          [
            {
              _key: urlBlockKey,
              _type: 'url',
              href: 'https://www.sanity.io',
            },
          ],
          'before',
          [{_key: 'k0'}],
        ),
        unset([{_key: 'k0'}]),
        unset([{_key: urlBlockKey}, 'href']),
      ])
    })
  })

  test('Scenario: `unset`ing block object `_key` `set`s a new `_key`', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'url', fields: [{name: 'href', type: 'string'}]}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    const urlBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: urlBlockKey,
        _type: 'url',
        href: 'https://www.sanity.io',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: urlBlockKey,
          _type: 'url',
          href: 'https://www.sanity.io',
        },
      ])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: 'k0',
              _type: 'block',
              children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        insert(
          [
            {
              _key: urlBlockKey,
              _type: 'url',
              href: 'https://www.sanity.io',
            },
          ],
          'before',
          [{_key: 'k0'}],
        ),
        unset([{_key: 'k0'}]),
      ])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: urlBlockKey}],
      props: ['_key'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k3',
          _type: 'url',
          href: 'https://www.sanity.io',
        },
      ])
      expect(patches.slice(4)).toEqual([
        set('k3', [{_key: urlBlockKey}, '_key']),
      ])
    })
  })

  test('Scenario: `unset`ing block object `_type` is a noop', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'url', fields: [{name: 'href', type: 'string'}]}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    const urlBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: urlBlockKey,
        _type: 'url',
        href: 'https://www.sanity.io',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: urlBlockKey,
          _type: 'url',
          href: 'https://www.sanity.io',
        },
      ])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: urlBlockKey}],
      props: ['_type', 'href'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: urlBlockKey,
          _type: 'url',
        },
      ])

      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: 'k0',
              _type: 'block',
              children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        insert(
          [
            {
              _key: urlBlockKey,
              _type: 'url',
              href: 'https://www.sanity.io',
            },
          ],
          'before',
          [{_key: 'k0'}],
        ),
        unset([{_key: 'k0'}]),
        unset([{_key: urlBlockKey}, 'href']),
      ])
    })
  })

  test('Scenario: `unset`ing text block `markDefs` leaves the marks in place', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const textBlockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue: [
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foo ',
              marks: [annotationKey],
            },
          ],
          style: 'normal',
          markDefs: [
            {_key: annotationKey, _type: 'link', href: 'https://example.com'},
          ],
        },
      ],
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: textBlockKey}],
      props: ['markDefs'],
    })

    await vi.waitFor(() => {
      // The mark stays: it now points at nothing and renders plain, the
      // same treatment as any other mark the editor cannot resolve.
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foo ',
              marks: [annotationKey],
            },
          ],
          style: 'normal',
          markDefs: [],
        },
      ])

      expect(patches).toEqual([
        unset([{_key: textBlockKey}, 'markDefs']),
        set([], [{_key: textBlockKey}, 'markDefs']),
      ])
    })
  })

  test('Scenario: `unset`ing text block `style` `set`s the default style', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    const textBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: textBlockKey,
        _type: 'block',
        children: [
          {_key: keyGenerator(), _type: 'span', text: 'Hello, world!'},
        ],
        style: 'h1',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
          ],
          markDefs: [],
          style: 'h1',
        },
      ])
      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: 'k0',
              _type: 'block',
              children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
              style: 'normal',
              markDefs: [],
            },
          ],
          'before',
          [0],
        ),
        insert(
          [
            {
              _key: textBlockKey,
              _type: 'block',
              children: [
                {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
              ],
              style: 'h1',
            },
          ],
          'before',
          [{_key: 'k0'}],
        ),
        unset([{_key: 'k0'}]),
        set([], [{_key: textBlockKey}, 'markDefs']),
      ])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: textBlockKey}],
      props: ['style'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches.slice(5)).toEqual([
        unset([{_key: textBlockKey}, 'style']),
        set('normal', [{_key: textBlockKey}, 'style']),
      ])
    })
  })

  test('Scenario: `unset`ing text block `listItem` and `level` removes them', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const block = {
      _key: blockKey,
      _type: 'block',
      children: [
        {_key: keyGenerator(), _type: 'span', text: 'Hello, world!', marks: []},
      ],

      style: 'normal',
      markDefs: [],
    }
    const listProps = {
      listItem: 'bullet',
      level: 1,
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [{...block, ...listProps}],
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {...block, ...listProps},
      ])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: blockKey}],
      props: ['listItem', 'level'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([block])
    })

    await vi.waitFor(() => {
      return expect(patches).toEqual([
        unset([{_key: blockKey}, 'listItem']),
        unset([{_key: blockKey}, 'level']),
      ])
    })
  })

  test('Scenario: `unset`ing text block `_key` `set`s a new `_key`', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    editor.send({
      type: 'block.unset',
      props: ['_key'],
      at: [{_key: 'k0'}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k2',
          _type: 'block',
          children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])

      expect(patches).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: 'k0',
              _type: 'block',
              children: [{_key: 'k1', _type: 'span', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        set('k2', [{_key: 'k0'}, '_key']),
      ])
    })
  })

  test('Scenario: `unset`ing text block `_type` is a noop', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
              }
            }
          }}
        />
      ),
    })

    const textBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: textBlockKey,
        _type: 'block',
        children: [
          {
            _key: keyGenerator(),
            _type: 'span',
            text: 'Hello, world!',
            marks: [],
          },
        ],
        markDefs: [],
        style: 'h1',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
          ],
          markDefs: [],
          style: 'h1',
        },
      ])
      expect(patches.slice(4)).toEqual([])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: textBlockKey}],
      props: ['_type', 'style'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches.slice(4)).toEqual([
        unset([{_key: textBlockKey}, 'style']),
        set('normal', [{_key: textBlockKey}, 'style']),
      ])
    })
  })

  test('Scenario: `unset`ing text block children removes them and normalization restores', async () => {
    let foreignValue: Array<PortableTextBlock> | undefined
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    const textBlockKey = keyGenerator()

    editor.send({
      type: 'insert.block',
      block: {
        _key: textBlockKey,
        _type: 'block',
        children: [
          {
            _key: keyGenerator(),
            _type: 'span',
            text: 'Hello, world!',
            marks: [],
          },
        ],
        markDefs: [],
        style: 'h1',
      },
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [
            {_key: 'k3', _type: 'span', text: 'Hello, world!', marks: []},
          ],
          markDefs: [],
          style: 'h1',
        },
      ])
      expect(patches.slice(4)).toEqual([])
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: textBlockKey}],
      props: ['children', 'style'],
    })

    await vi.waitFor(() => {
      // Children are unset then normalization restores an empty span.
      // Style is unset then normalization restores the default.
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: textBlockKey,
          _type: 'block',
          children: [{_key: 'k4', _type: 'span', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches.slice(4)).toEqual([
        unset([{_key: textBlockKey}, 'children']),
        unset([{_key: textBlockKey}, 'style']),
        set([], [{_key: textBlockKey}, 'children']),
        setIfMissing([], [{_key: textBlockKey}, 'children']),
        insert([{_key: 'k4', _type: 'span', text: '', marks: []}], 'before', [
          {_key: textBlockKey},
          'children',
          0,
        ]),
        set('normal', [{_key: textBlockKey}, 'style']),
        unset([]),
      ])
      expect(foreignValue).toEqual(undefined)
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const expectedValue = [
        {
          _key: textBlockKey,
          _type: 'block',
          children: [{_key: 'k4', _type: 'span', text: 'f', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ]

      expect(editor.getSnapshot().context.value).toEqual(expectedValue)
      expect(foreignValue).toEqual(expectedValue)
      expect(patches.slice(11)).toEqual([
        setIfMissing([], []),
        insert(
          [
            {
              _key: textBlockKey,
              _type: 'block',
              children: [{_key: 'k4', _type: 'span', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
          'before',
          [0],
        ),
        diffMatchPatch('', 'f', [
          {_key: textBlockKey},
          'children',
          {_key: 'k4'},
          'text',
        ]),
      ])
    })
  })

  test('Scenario: `block.unset` at an annotation path unsets props on the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
        lists: [{name: 'bullet'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: spanKey, _type: 'span', text: 'foo', marks: [linkKey]},
          ],
          markDefs: [{_key: linkKey, _type: 'link', href: 'https://a'}],
          style: 'h1',
          listItem: 'bullet',
          level: 1,
        },
      ],
    })

    editor.send({
      type: 'block.unset',
      at: [{_key: blockKey}, 'markDefs', {_key: linkKey}],
      props: ['listItem', 'level'],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: spanKey, _type: 'span', text: 'foo', marks: [linkKey]},
          ],
          markDefs: [{_key: linkKey, _type: 'link', href: 'https://a'}],
          style: 'h1',
        },
      ])
    })
  })

  test('Scenario: `block.unset` at a path into a container whose child field is missing leaves the container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {name: 'content', type: 'array', of: [{type: 'block'}]},
              {name: 'tone', type: 'string'},
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          tone: 'info',
          content: [
            {
              _type: 'block',
              _key: fooKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
                render: ({attributes, children}) => (
                  <aside {...attributes}>{children}</aside>
                ),
              }),
            ]}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.unset in missing content',
                actions: [
                  () => [
                    execute({
                      type: 'block.unset',
                      at: [{_key: calloutKey}],
                      props: ['content'],
                    }),
                    execute({
                      type: 'block.unset',
                      at: [{_key: calloutKey}, 'content', 0],
                      props: ['tone'],
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.unset in missing content'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          tone: 'info',
          content: [
            {
              _type: 'block',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})
