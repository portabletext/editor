import type {Patch} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const schemaDefinition = defineSchema({
  blockObjects: [
    {name: 'row'},
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}],
        },
      ],
    },
    {
      name: 'table',
      fields: [
        {
          name: 'rows',
          type: 'array',
          of: [
            {
              type: 'object',
              name: 'row',
              fields: [
                {
                  name: 'cells',
                  type: 'array',
                  of: [
                    {
                      type: 'object',
                      name: 'cell',
                      fields: [
                        {
                          name: 'content',
                          type: 'array',
                          of: [{type: 'block'}],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
})

const tableContainers = [
  defineContainer({
    type: 'table',
    arrayField: 'rows',
    render: ({children}) => <>{children}</>,
  }),
  defineContainer({
    type: 'row',
    arrayField: 'cells',
    render: ({children}) => <>{children}</>,
  }),
  defineContainer({
    type: 'cell',
    arrayField: 'content',
    render: ({children}) => <>{children}</>,
  }),
]

const calloutContainers = [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({children}) => <>{children}</>,
  }),
]

const renamedTextBlockSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', name: 'paragraph'}, {type: 'callout'}],
        },
      ],
    },
    {
      name: 'paragraph',
      fields: [
        {name: 'body', type: 'array', of: [{type: 'block'}, {type: 'callout'}]},
      ],
    },
  ],
})

const renamedTextBlockContainers = [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({children}) => <>{children}</>,
  }),
  defineContainer({
    type: 'paragraph',
    arrayField: 'body',
    render: ({children}) => <>{children}</>,
  }),
]

describe('container normalization', () => {
  test('Scenario: A top-level registration stays inert where the schema declares the type without the registered arrayField', async () => {
    // Registration is type-keyed; activation is position-gated.
    // The test schema declares `row` twice:
    //   - root: `{name: 'row'}` (void, no fields)
    //   - inline inside `table.rows.of`: with a `cells` field
    // A top-level `defineContainer({type: 'row', arrayField: 'cells'})`
    // registers `row` as a container. At the root position, schema
    // declares `row` without `cells` - the registration is inert and
    // the top-level row stays as a bare void object. The same
    // registration still activates at the inline-table position
    // (covered by other tests in this suite).
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const rowKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'row',
          _key: rowKey,
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'row',
          _key: rowKey,
        },
      ])
    })
  })

  test('Scenario: A container block normalizes to a cursor-ready structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()

    const patches: Array<Patch> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={tableContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'k5',
              cells: [
                {
                  _type: 'cell',
                  _key: 'k6',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k7',
                      children: [
                        {
                          _type: 'span',
                          _key: 'k8',
                          text: '',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
      },
    })
    editor.send({type: 'insert.text', text: ' '})

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: tableKey}, 'rows'],
          value: [{_type: 'row', _key: 'k5'}],
        },
        {
          type: 'set',
          path: [{_key: tableKey}, 'rows', {_key: 'k5'}, 'cells'],
          value: [{_type: 'cell', _key: 'k6'}],
        },
        {
          type: 'set',
          path: [
            {_key: tableKey},
            'rows',
            {_key: 'k5'},
            'cells',
            {_key: 'k6'},
            'content',
          ],
          value: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: '@@ -1,5 +1,6 @@\n hello\n+ \n',
        },
      ])
    })
  })

  test('Scenario: A callout container normalizes to a cursor-ready structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const patches: Array<Patch> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k5',
              children: [
                {
                  _type: 'span',
                  _key: 'k6',
                  text: '',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
      },
    })
    editor.send({type: 'insert.text', text: ' '})

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: 'k5',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
            },
          ],
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: '@@ -1,5 +1,6 @@\n hello\n+ \n',
        },
      ])
    })
  })

  test('Scenario: A text block with missing children normalizes to have an empty span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {
              _type: 'span',
              _key: 'k3',
              text: '',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: An incoming patch that unsets container children has the structure restored', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [
                {
                  _type: 'cell',
                  _key: cellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: contentBlockKey,
                      children: [
                        {
                          _type: 'span',
                          _key: contentSpanKey,
                          text: '',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    // Verify initial value is correct
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [
                {
                  _type: 'cell',
                  _key: cellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: contentBlockKey,
                      children: [
                        {
                          _type: 'span',
                          _key: contentSpanKey,
                          text: '',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })

    // Simulate a remote unset of the rows field
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: tableKey}, 'rows'],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'k9',
              cells: [
                {
                  _type: 'cell',
                  _key: 'k10',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k11',
                      children: [
                        {
                          _type: 'span',
                          _key: 'k12',
                          text: '',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A text block missing children inside a container is normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()

    const patches: Array<Patch> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: 'k6',
                  text: '',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
      },
    })
    editor.send({type: 'insert.text', text: ' '})

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          type: 'set',
          path: [
            {_key: calloutKey},
            'content',
            {_key: contentBlockKey},
            'children',
          ],
          value: [],
        },
        {
          type: 'setIfMissing',
          path: [
            {_key: calloutKey},
            'content',
            {_key: contentBlockKey},
            'children',
          ],
          value: [],
        },
        {
          type: 'insert',
          path: [
            {_key: calloutKey},
            'content',
            {_key: contentBlockKey},
            'children',
            0,
          ],
          position: 'before',
          items: [{_type: 'span', _key: 'k6', text: '', marks: []}],
        },
        {
          type: 'diffMatchPatch',
          path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
          value: '@@ -1,5 +1,6 @@\n hello\n+ \n',
        },
      ])
    })
  })

  test('Scenario: Duplicate keys in container children are fixed', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [],
            },
            {
              _type: 'row',
              _key: rowKey,
              cells: [],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [
                {
                  _type: 'cell',
                  _key: 'k10',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k11',
                      children: [
                        {_type: 'span', _key: 'k12', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
            {
              _type: 'row',
              _key: 'k6',
              cells: [
                {
                  _type: 'cell',
                  _key: 'k7',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k8',
                      children: [
                        {_type: 'span', _key: 'k9', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Three container children sharing a `_key` each end with a distinct key', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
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
          <NodePlugin nodes={calloutContainers} />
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
        </>
      ),
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'k7',
              children: [
                {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'k8',
              children: [
                {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', 1, '_key'],
          value: 'k7',
        },
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', 2, '_key'],
          value: 'k8',
        },
      ])
    })
  })

  test('Scenario: An incoming patch that unsets a container field has the field restored by normalization', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: contentSpanKey,
                  text: '',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    await vi.waitFor(() => {
      const value = editor.getSnapshot().context.value
      const callout = value[1] as Record<string, unknown>
      expect(Array.isArray(callout['content'])).toBe(true)
    })

    // Simulate a remote patch that removes the content field
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: calloutKey}, 'content'],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Multiple containers in the same document normalize independently', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()
    const calloutKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ],
      children: (
        <NodePlugin nodes={[...tableContainers, ...calloutContainers]} />
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k0',
          _type: 'block',
          children: [
            {
              _key: 'k1',
              _type: 'span',
              marks: [],
              text: 'hello',
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: 'k2',
          _type: 'table',
          rows: [
            {
              _key: 'k8',
              _type: 'row',
              cells: [
                {
                  _key: 'k9',
                  _type: 'cell',
                  content: [
                    {
                      _key: 'k10',
                      _type: 'block',
                      children: [
                        {
                          _key: 'k11',
                          _type: 'span',
                          marks: [],
                          text: '',
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          _key: 'k3',
          _type: 'callout',
          content: [
            {
              _key: 'k6',
              _type: 'block',
              children: [
                {
                  _key: 'k7',
                  _type: 'span',
                  marks: [],
                  text: '',
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A container inserted via an incoming patch is normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    // Insert a bare callout via incoming patch
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [
            {
              _type: 'callout',
              _key: 'remote-callout',
            },
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: 'remote-callout',
          content: [
            {
              _type: 'block',
              _key: 'k4',
              children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A block inserted into the missing content of a bare callout in the same incoming batch lands in its content', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [{_type: 'callout', _key: calloutKey}],
          origin: 'remote',
        },
        {
          type: 'insert',
          path: [{_key: calloutKey}, 'content', 0],
          position: 'before',
          items: [
            {
              _type: 'block',
              _key: insertedBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: insertedSpanKey,
                  text: 'bar',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: insertedBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: insertedSpanKey,
                  text: 'bar',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A void container with an empty child array is not normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [],
        },
      ],
      // No ContainerPlugin: table is treated as a void block object
    })

    // Give normalization time to run (it shouldn't touch the table)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [],
        },
      ])
    })
  })

  test('Scenario: A deeply nested container block with missing children is normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const contentBlockKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [
                {
                  _type: 'cell',
                  _key: cellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: contentBlockKey,
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: rowKey,
              cells: [
                {
                  _type: 'cell',
                  _key: cellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: contentBlockKey,
                      children: [
                        {
                          _type: 'span',
                          _key: 'k8',
                          text: '',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test("Scenario: An empty container field normalizes to a placeholder block in the field's own style", async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', styles: [{name: 'monospace'}]}],
              },
            ],
          },
        ],
      }),
      initialValue: [{_type: 'callout', _key: calloutKey, content: []}],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
              markDefs: [],
              style: 'monospace',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A recursive type declared inline with an empty child array two levels deep normalizes to a placeholder block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const sectionKey = keyGenerator()
    const outerSubsectionKey = keyGenerator()
    const innerSubsectionKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const fooBlock = {
      _type: 'block',
      _key: fooBlockKey,
      children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'section',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {type: 'block'},
                  {
                    type: 'object',
                    name: 'subsection',
                    fields: [
                      {
                        name: 'content',
                        type: 'array',
                        of: [{type: 'block'}, {type: 'subsection'}],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'section',
          _key: sectionKey,
          content: [
            {
              _type: 'subsection',
              _key: outerSubsectionKey,
              content: [
                fooBlock,
                {_type: 'subsection', _key: innerSubsectionKey, content: []},
              ],
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'section',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'subsection',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'section',
          _key: sectionKey,
          content: [
            {
              _type: 'subsection',
              _key: outerSubsectionKey,
              content: [
                fooBlock,
                {
                  _type: 'subsection',
                  _key: innerSubsectionKey,
                  content: [
                    {
                      _type: 'block',
                      _key: 'k7',
                      children: [
                        {_type: 'span', _key: 'k8', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Removing the last child from a container triggers normalization', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: contentSpanKey,
                  text: 'inside',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toHaveLength(2)
    })

    // Remove the content block via incoming patch, leaving content: []
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: calloutKey}, 'content', {_key: contentBlockKey}],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A late container registration normalizes an existing void container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ],
      // No ContainerPlugin initially: callout is void
    })

    // Verify the callout stays as-is (void, no normalization)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ])
    })

    // Late-register a container for callout
    editor.registerNode({
      node: defineContainer({
        type: 'callout',
        arrayField: 'content',
      }),
    })

    // Normalization should now kick in and populate the callout
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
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

  test('Scenario: A container block with no `_key` gets a key via numeric index', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const patches: Array<Patch> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    // Insert a callout whose content block and span both lack _key.
    // Normalization must assign keys using numeric indices at container depth.
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [
            {
              _type: 'callout',
              _key: calloutKey,
              content: [
                {
                  _type: 'block',
                  children: [{_type: 'span', text: '', marks: []}],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k6',
              children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', 0, 'children', 0, '_key'],
          value: 'k5',
        },
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', 0, '_key'],
          value: 'k6',
        },
      ])
    })
  })

  test('Scenario: A non-block editable field produces a warning and is excluded', async () => {
    const cardSchemaDefinition = defineSchema({
      blockObjects: [
        {
          name: 'card',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}],
            },
            {
              name: 'tags',
              type: 'array',
              of: [{type: 'string'}],
            },
          ],
        },
      ],
    })

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const cardKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: cardSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'card',
          _key: cardKey,
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'card',
              // 'tags' is a primitive-only array; the engine warn-and-excludes
              // it at runtime. With type narrowing dropped from v2, this is
              // a runtime-only check (no compile-time rejection).
              arrayField: 'tags',
              render: ({children}) => <>{children}</>,
            }),
          ]}
        />
      ),
    })

    // The card should NOT be normalized because 'tags' is excluded
    // (primitive types only)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'card',
          _key: cardKey,
        },
      ])
    })

    expect(warnSpy).toHaveBeenCalledWith(
      'registerNode: field "tags" on type "card" contains only primitive types and cannot hold block content. Registration skipped.',
    )

    warnSpy.mockRestore()
  })

  test('Scenario: Three independent containers normalize without interference', async () => {
    const multiContainerSchemaDefinition = defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
        {
          name: 'row',
        },
        {
          name: 'table',
          fields: [
            {
              name: 'rows',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'row',
                  fields: [
                    {
                      name: 'cells',
                      type: 'array',
                      of: [
                        {
                          type: 'object',
                          name: 'cell',
                          fields: [
                            {
                              name: 'content',
                              type: 'array',
                              of: [{type: 'block'}],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'figure',
          fields: [
            {
              name: 'caption',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    })

    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const tableKey = keyGenerator()
    const figureKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: multiContainerSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
        {
          _type: 'table',
          _key: tableKey,
        },
        {
          _type: 'figure',
          _key: figureKey,
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'table',
              arrayField: 'rows',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'row',
              arrayField: 'cells',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'cell',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'figure',
              arrayField: 'caption',
              render: ({children}) => <>{children}</>,
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k0',
          _type: 'block',
          children: [
            {
              _key: 'k1',
              _type: 'span',
              marks: [],
              text: 'hello',
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: 'k2',
          _type: 'callout',
          content: [
            {
              _key: 'k13',
              _type: 'block',
              children: [
                {
                  _key: 'k14',
                  _type: 'span',
                  marks: [],
                  text: '',
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _key: 'k3',
          _type: 'table',
          rows: [
            {
              _key: 'k9',
              _type: 'row',
              cells: [
                {
                  _key: 'k10',
                  _type: 'cell',
                  content: [
                    {
                      _key: 'k11',
                      _type: 'block',
                      children: [
                        {
                          _key: 'k12',
                          _type: 'span',
                          marks: [],
                          text: '',
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          _key: 'k4',
          _type: 'figure',
          caption: [
            {
              _key: 'k7',
              _type: 'block',
              children: [
                {
                  _key: 'k8',
                  _type: 'span',
                  marks: [],
                  text: '',
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A full container hierarchy normalizes at all levels', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [],
                },
              ],
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'table',
              arrayField: 'rows',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'row',
              arrayField: 'cells',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'cell',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k5',
                      children: [
                        {_type: 'span', _key: 'k6', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A shallow table normalizes to a full cursor-ready structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'table',
              arrayField: 'rows',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'row',
              arrayField: 'cells',
              render: ({children}) => <>{children}</>,
            }),
            defineContainer({
              type: 'cell',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [{_type: 'table'}],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: 'k4',
          rows: [
            {
              _type: 'row',
              _key: 'k5',
              cells: [
                {
                  _type: 'cell',
                  _key: 'k6',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k7',
                      children: [
                        {_type: 'span', _key: 'k8', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Unregistering a container reverts it to void', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ],
    })

    const unregisterCallout = editor.registerNode({
      node: defineContainer({
        type: 'callout',
        arrayField: 'content',
      }),
    })

    // Verify normalization happened
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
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

    // Unregister the container via the public registerNode return
    unregisterCallout()

    // Send a new value with a callout with empty content
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [],
          origin: 'remote',
        },
      ],
    })

    // The empty content array should NOT be normalized because the type
    // is no longer editable
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [],
        },
      ])
    })
  })

  test('Scenario: Calling the unregister function returned from editor.registerNode reverts the container to void', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
        },
      ],
    })

    const unregister = editor.registerNode({
      node: defineContainer({
        type: 'callout',
        arrayField: 'content',
      }),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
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

    unregister()

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [],
        },
      ])
    })
  })

  test('Scenario: Unmounting ContainerPlugin reverts the container to void', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const initialValue = [
      {
        _type: 'block' as const,
        _key: blockKey,
        children: [
          {_type: 'span' as const, _key: spanKey, text: 'hello', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
      },
    ]

    const {editor, rerender} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: <NodePlugin nodes={calloutContainers} />,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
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

    await rerender({
      keyGenerator,
      schemaDefinition,
      initialValue,
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [],
        },
      ])
    })
  })
  test('Scenario: A partial nested subtree inserted via patches has its leaves normalized to placeholder blocks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    // Insert a partially-formed table: rows + cells are scaffolded, but each
    // cell's `content` field is missing entirely. Normalization should walk
    // descendants of the insertion and fill each cell's content with a
    // placeholder block.
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [
            {
              _type: 'table',
              _key: 'table-0',
              rows: [
                {
                  _type: 'row',
                  _key: 'row-0',
                  cells: [
                    {_type: 'cell', _key: 'cell-0'},
                    {_type: 'cell', _key: 'cell-1'},
                  ],
                },
              ],
            },
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: 'table-0',
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k6',
                      children: [
                        {_type: 'span', _key: 'k7', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: 'cell-1',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k4',
                      children: [
                        {_type: 'span', _key: 'k5', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A partial nested subtree inserted via an insert.block event has its leaves normalized to placeholder blocks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    // Same shape as the patches test above, but inserted via the
    // `insert.block` event instead. The contract for normalization should not
    // depend on the origin of the operation.
    editor.send({
      type: 'insert.block',
      block: {
        _type: 'table',
        _key: 'table-0',
        rows: [
          {
            _type: 'row',
            _key: 'row-0',
            cells: [
              {_type: 'cell', _key: 'cell-0'},
              {_type: 'cell', _key: 'cell-1'},
            ],
          },
        ],
      },
      placement: 'after',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: 'table-0',
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k6',
                      children: [
                        {_type: 'span', _key: 'k7', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: 'cell-1',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k4',
                      children: [
                        {_type: 'span', _key: 'k5', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A partial row inserted into an existing table via patches has its cell content normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    // Insert a partial row directly into the table's `rows` field via a
    // remote patch. The row's only cell has no `content` field at all;
    // normalization should fill it.
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: tableKey}, 'rows', {_key: 'row-0'}],
          position: 'after',
          items: [
            {
              _type: 'row',
              _key: 'row-1',
              cells: [{_type: 'cell', _key: 'cell-1'}],
            },
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
            {
              _type: 'row',
              _key: 'row-1',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-1',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k3',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 'k4', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A partial row inserted into an existing table via insert.block has its cell content normalized', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    // Same shape but via insert.block targeting the reference row's path.
    editor.send({
      type: 'insert.block',
      block: {
        _type: 'row',
        _key: 'row-1',
        cells: [{_type: 'cell', _key: 'cell-1'}],
      },
      placement: 'after',
      at: {
        anchor: {path: [{_key: tableKey}, 'rows', {_key: 'row-0'}], offset: 0},
        focus: {path: [{_key: tableKey}, 'rows', {_key: 'row-0'}], offset: 0},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
            {
              _type: 'row',
              _key: 'row-1',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-1',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k3',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 'k4', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A partial row inserted at a nested path with a nested-`of` registration has its cell content normalized', async () => {
    // Mirrors plugin-table's exact setup: single top-level container with
    // nested-`of` children, partial row inserted at a NESTED path.
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()

    const nestedTableContainer = defineContainer({
      type: 'table',
      arrayField: 'rows',
      render: ({children}) => <>{children}</>,
      of: [
        defineContainer({
          type: 'row',
          arrayField: 'cells',
          render: ({children}) => <>{children}</>,
          of: [
            defineContainer({
              type: 'cell',
              arrayField: 'content',
              render: ({children}) => <>{children}</>,
            }),
          ],
        }),
      ],
    })

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[nestedTableContainer]} />,
    })

    editor.send({
      type: 'insert.block',
      block: {
        _type: 'row',
        _key: 'row-1',
        cells: [{_type: 'cell', _key: 'cell-1'}],
      },
      placement: 'after',
      at: {
        anchor: {path: [{_key: tableKey}, 'rows', {_key: 'row-0'}], offset: 0},
        focus: {path: [{_key: tableKey}, 'rows', {_key: 'row-0'}], offset: 0},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: 'row-0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'b0',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 's0', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
            {
              _type: 'row',
              _key: 'row-1',
              cells: [
                {
                  _type: 'cell',
                  _key: 'cell-1',
                  content: [
                    {
                      _type: 'block',
                      _key: 'k3',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: 'k4', text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Emptying a container through an incoming patch inserts a placeholder block', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: calloutKey}, 'content', {_key: contentBlockKey}],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'setIfMissing',
          path: [{_key: calloutKey}, 'content'],
          value: [],
        },
        {
          type: 'insert',
          path: [{_key: calloutKey}, 'content', 0],
          position: 'before',
          items: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Unsetting a container field through an incoming patch sets the field with a placeholder block', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: calloutKey}, 'content'],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A typeless node inserted into a container gets the block type', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: calloutKey}, 'content', {_key: contentBlockKey}],
          position: 'after',
          items: [
            {
              _key: 'typeless-block',
              children: [
                {_type: 'span', _key: 'typeless-span', text: 'baz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'typeless-block',
              children: [
                {_type: 'span', _key: 'typeless-span', text: 'baz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [
            {_key: calloutKey},
            'content',
            {_key: 'typeless-block'},
            '_type',
          ],
          value: 'block',
        },
      ])
    })
  })

  test('Scenario: A row inserted with a duplicate `_key` is renamed via numeric index', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const cellBlockKey = keyGenerator()
    const cellSpanKey = keyGenerator()
    const row = {
      _type: 'row',
      _key: rowKey,
      cells: [
        {
          _type: 'cell',
          _key: cellKey,
          content: [
            {
              _type: 'block',
              _key: cellBlockKey,
              children: [
                {_type: 'span', _key: cellSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
    }
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'table',
        _key: tableKey,
        rows: [row],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={tableContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: tableKey}, 'rows', {_key: rowKey}],
          position: 'after',
          items: [row],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'table',
          _key: tableKey,
          rows: [row, {...row, _key: 'k9'}],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: tableKey}, 'rows', 1, '_key'],
          value: 'k9',
        },
      ])
    })
  })

  test('Scenario: Undoing a local unset of a container field unsets the field set with a placeholder block', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({type: 'unset', at: [{_key: calloutKey}, 'content']})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(patches).toEqual([
        {type: 'unset', path: [{_key: calloutKey}, 'content']},
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
        {type: 'unset', path: [{_key: calloutKey}, 'content']},
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Undoing a local set of a container field to `null` sets the field back to `null`', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({type: 'set', at: [{_key: calloutKey}, 'content'], value: null})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(patches).toEqual([
        {type: 'set', path: [{_key: calloutKey}, 'content'], value: null},
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
        {type: 'set', path: [{_key: calloutKey}, 'content'], value: null},
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Undoing a local emptying of a container field removes the inserted placeholder block', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({type: 'set', at: [{_key: calloutKey}, 'content'], value: []})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(patches).toEqual([
        {type: 'set', path: [{_key: calloutKey}, 'content'], value: []},
        {
          type: 'setIfMissing',
          path: [{_key: calloutKey}, 'content'],
          value: [],
        },
        {
          type: 'insert',
          path: [{_key: calloutKey}, 'content', 0],
          position: 'before',
          items: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
        {type: 'unset', path: [{_key: calloutKey}, 'content', {_key: 'k7'}]},
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: contentBlockKey,
              children: [
                {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Undo keeps the placeholder block an incoming container field unset produced', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const contentBlockKey = keyGenerator()
    const contentSpanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: contentBlockKey,
            children: [
              {_type: 'span', _key: contentSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={calloutContainers} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'unset',
          path: [{_key: calloutKey}, 'content'],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})
    editor.send({type: 'set', at: [{_key: blockKey}, 'style'], value: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'h1',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content'],
          value: [
            {
              _type: 'block',
              _key: 'k7',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 'k8', text: '', marks: []}],
            },
          ],
        },
        {type: 'set', path: [{_key: blockKey}, 'style'], value: 'h1'},
      ])
    })
  })

  test("Scenario: A container registered under a renamed text block's name does not normalize the text block's own array field", async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const patches: Array<Patch> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedTextBlockSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              body: [{_type: 'callout', content: []}],
            },
          ],
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={renamedTextBlockContainers} />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: ' '})

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          type: 'diffMatchPatch',
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
            'text',
          ],
          value: '@@ -1,3 +1,4 @@\n foo\n+ \n',
        },
      ])
    })
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'paragraph',
            _key: paragraphKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo ', marks: []}],
            markDefs: [],
            style: 'normal',
            body: [{_type: 'callout', content: []}],
          },
        ],
      },
    ])
  })
})

const renamedSchemaDefinition = defineSchema({
  annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', name: 'paragraph'}],
        },
      ],
    },
  ],
})

const renamedCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  of: [defineTextBlock({type: 'paragraph'})],
  render: ({children}) => <>{children}</>,
})

describe('non-object entries in a text block the container field renames', () => {
  test('Scenario: A `null` entry in the `markDefs` of a renamed text block is removed on load', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: [linkKey]},
              ],
              markDefs: [{_type: 'link', _key: linkKey, href: 'foo'}, null!],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={[renamedCalloutContainer]} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: [linkKey]},
              ],
              markDefs: [{_type: 'link', _key: linkKey, href: 'foo'}],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'unset',
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'markDefs',
            1,
          ],
        },
      ])
    })
  })

  test('Scenario: A `null` entry an incoming patch puts in the `children` of a renamed text block is removed', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'paragraph',
            _key: paragraphKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue,
      children: (
        <>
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
          <NodePlugin nodes={[renamedCalloutContainer]} />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
          ],
          value: [
            {_type: 'span', _key: spanKey, text: 'foo', marks: []},
            null!,
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'unset',
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            1,
          ],
        },
      ])
    })
  })
})

const renamedFieldSchemaDefinition = defineSchema({
  annotations: [{name: 'link'}],
  decorators: [{name: 'strong'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', name: 'paragraph'}],
        },
      ],
    },
  ],
})

const renamedFieldContainers = [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    of: [defineTextBlock({type: 'paragraph'})],
    render: ({children}) => <>{children}</>,
  }),
]

const renamedRootSchemaDefinition = defineSchema({
  block: {name: 'text'},
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const renamedRootContainers = [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    of: [defineTextBlock({type: 'text'})],
    render: ({children}) => <>{children}</>,
  }),
]

const bothRenamedSchemaDefinition = defineSchema({
  block: {name: 'text'},
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', name: 'paragraph'}],
        },
      ],
    },
  ],
})

describe('canonical corrections inside a container', () => {
  test('Scenario: A local edit fills in `style` and `markDefs` on a text block the field renames', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
            },
          ],
        },
      ],
      children: (
        <>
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
          <NodePlugin nodes={renamedFieldContainers} />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo!', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(patches).toEqual([
        {
          type: 'diffMatchPatch',
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
            'text',
          ],
          value: '@@ -1,3 +1,4 @@\n foo\n+!\n',
        },
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', {_key: blockKey}, 'markDefs'],
          value: [],
        },
        {
          type: 'set',
          path: [{_key: calloutKey}, 'content', {_key: blockKey}, 'style'],
          value: 'normal',
        },
      ])
    })
  })

  test('Scenario: A local edit fills in `style` and `markDefs` on a text block in a plain field when the root block is renamed', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedRootSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'text',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedRootContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'text',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo!', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit fills in `style` and `markDefs` on a text block the field renames when the root block is renamed too', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: bothRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo!', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit merges adjacent same-mark spans in a text block the field renames', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const barKey = keyGenerator()
    const bazKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: fooKey, text: 'foo', marks: ['strong']},
                {_type: 'span', _key: barKey, text: 'bar', marks: ['strong']},
                {_type: 'span', _key: bazKey, text: 'baz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: bazKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: bazKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: fooKey,
                  text: 'foobar',
                  marks: ['strong'],
                },
                {_type: 'span', _key: bazKey, text: 'baz!', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit tidies the markDefs of a text block the field renames', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const emptyKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: fooKey, text: 'foo', marks: []},
                {
                  _type: 'span',
                  _key: emptyKey,
                  text: '',
                  marks: [annotationKey],
                },
              ],
              markDefs: [
                {_key: annotationKey, _type: 'link'},
                {_key: annotationKey, _type: 'link'},
              ],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: fooKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: fooKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: fooKey, text: 'foo!', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit clears the annotation of the sole, now-empty span of a text block the field renames', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: spanKey,
                  text: 'foo',
                  marks: [annotationKey],
                },
              ],
              markDefs: [{_key: annotationKey, _type: 'link'}],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'child.set',
      at: [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      props: {text: ''},
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit leaves one of two duplicate markDefs a span still references in a text block the field renames', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: spanKey,
                  text: 'foo',
                  marks: [annotationKey],
                },
              ],
              markDefs: [
                {_key: annotationKey, _type: 'link'},
                {_key: annotationKey, _type: 'link'},
              ],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 1,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: spanKey,
                  text: 'f!oo',
                  marks: [annotationKey],
                },
              ],
              markDefs: [{_key: annotationKey, _type: 'link'}],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A local edit leaves a root-named block alone inside a field that renames the text block', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const paragraphSpanKey = keyGenerator()
    const blockKey = keyGenerator()
    const blockSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedFieldSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: paragraphSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: blockSpanKey, text: 'bar', marks: []},
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={renamedFieldContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: paragraphSpanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: paragraphSpanKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: paragraphKey,
              children: [
                {
                  _type: 'span',
                  _key: paragraphSpanKey,
                  text: 'foo!',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: blockSpanKey, text: 'bar', marks: []},
              ],
            },
          ],
        },
      ])
    })

    expect(consoleError.mock.calls).toEqual([
      ['Unable to find Block Object "block" in Schema'],
    ])
  })
})

describe('canonical corrections with a key-only mark definition', () => {
  test('Scenario: A local edit clears a key-only annotation off an emptied span in a root block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({annotations: [{name: 'link'}]}),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: spanKey, text: 'f', marks: [annotationKey]},
          ],
          markDefs: [{_key: annotationKey}],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
      },
    })
    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: A local edit clears a key-only annotation off an emptied span in a plain `block` field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const annotationKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: spanKey,
                  text: 'f',
                  marks: [annotationKey],
                },
              ],
              markDefs: [{_key: annotationKey}],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={calloutContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 1,
        },
      },
    })
    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})
