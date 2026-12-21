import {applyAll, type Patch} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {createRef, type RefObject} from 'react'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineBehavior, raise} from '../src/behaviors'
import {PortableTextEditor} from '../src/editor/PortableTextEditor'
import {buildIndexMaps} from '../src/internal-utils/build-index-maps'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {InternalPortableTextEditorRefPlugin} from '../src/plugins/plugin.internal.portable-text-editor-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'

const schemaDefinition = defineSchema({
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
  ],
})

const calloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  render: ({attributes, children}) => (
    <div data-testid="callout" {...attributes}>
      {children}
    </div>
  ),
})

const childrenFieldSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {name: 'title', type: 'string'},
        {name: 'children', type: 'array', of: [{type: 'block'}]},
      ],
    },
  ],
})

const childrenFieldNodes = [
  defineContainer({
    type: 'callout',
    arrayField: 'children',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
]

describe('empty container field points', () => {
  test('Scenario: Formatting an object-only field does not create a paragraph', async () => {
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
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
                of: [
                  {
                    type: 'object',
                    name: 'item',
                    fields: [{name: 'title', type: 'string'}],
                  },
                ],
              },
            ],
          },
        ],
      }),
      children: <NodePlugin nodes={[calloutContainer]} />,
    })
    const {context} = editor.getSnapshot()
    context.value = [{_type: 'callout', _key: owner, content: []}]
    const path = [{_key: owner}, 'content']
    context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    editor.send({type: 'style.toggle', style: 'h1'})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: owner, content: []},
    ])
  })

  test('Scenario: Raised edits in different empty fields share one undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const first = keyGenerator()
    const second = keyGenerator()
    const next = [{_key: second}, 'content']
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {_type: 'callout', _key: first, content: []},
        {_type: 'callout', _key: second, content: []},
      ],
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  () => [
                    raise({type: 'insert.text', text: 'foo'}),
                    raise({
                      type: 'select',
                      at: {
                        anchor: {path: next, offset: 0},
                        focus: {path: next, offset: 0},
                        backward: false,
                      },
                    }),
                    raise({type: 'insert.text', text: 'bar'}),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: first}, 'content']
    current.snapshot.context.value = [
      {_type: 'callout', _key: first, content: []},
      {_type: 'callout', _key: second, content: []},
    ]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    current.snapshot.context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'custom.foo'})
    const key = createTestKeyGenerator('edit')
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: first,
        content: [
          {
            _type: 'block',
            _key: key(),
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: key(), text: 'foo', marks: []}],
          },
        ],
      },
      {
        _type: 'callout',
        _key: second,
        content: [
          {
            _type: 'block',
            _key: key(),
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: key(), text: 'bar', marks: []}],
          },
        ],
      },
    ])
    expect(current.history.undos.length).toEqual(1)
  })

  for (const action of [
    'move.block',
    'set',
    'unset',
    'remove.text',
    'select',
    'decorator.toggle',
    'insert.text',
  ] as const) {
    test(`Scenario: ${action} elsewhere leaves the empty container untouched`, async () => {
      const keyGenerator = createTestKeyGenerator()
      const owner = keyGenerator()
      const first = keyGenerator()
      const span = keyGenerator()
      const second = keyGenerator()
      const otherSpan = keyGenerator()
      const ref = createRef<PortableTextEditorEngine>()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          ...schemaDefinition,
          decorators: [{name: 'strong'}],
        }),
        children: (
          <>
            <NodePlugin nodes={[calloutContainer]} />
            <InternalEditorEngineRefPlugin ref={ref} />
          </>
        ),
      })
      const engine = ref.current!
      const {context} = engine.snapshot
      const empty = {_type: 'callout', _key: owner, content: []}
      const foo = {
        _type: 'block',
        _key: first,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
      }
      const bar = {
        _type: 'block',
        _key: second,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: otherSpan, text: 'bar', marks: []}],
      }
      context.value = [
        empty,
        action === 'unset' ? {...foo, foo: 'bar'} : foo,
        bar,
      ]
      const caret = {path: [{_key: owner}, 'content'], offset: 0}
      context.selection = {anchor: caret, focus: caret, backward: false}
      buildIndexMaps(context, {indexMap: engine.indexMap})
      const path = [{_key: first}, 'children', {_key: span}]
      const point = {path, offset: 3}
      const at = {anchor: point, focus: point, backward: false}
      if (action === 'insert.text') {
        editor.send({type: action, at: path, offset: 0, text: 'baz'})
        expect(editor.getSnapshot().context.value).toEqual([
          empty,
          {
            ...foo,
            children: [{_type: 'span', _key: span, text: 'bazfoo', marks: []}],
          },
          bar,
        ])
      } else if (action === 'move.block') {
        editor.send({type: action, at: [{_key: first}], to: [{_key: second}]})
        expect(editor.getSnapshot().context.value).toEqual([empty, bar, foo])
      } else if (action === 'set') {
        editor.send({type: action, at: [{_key: first}, 'foo'], value: 'bar'})
        expect(editor.getSnapshot().context.value).toEqual([
          empty,
          {...foo, foo: 'bar'},
          bar,
        ])
      } else if (action === 'remove.text') {
        editor.send({type: action, at: path, offset: 0, text: 'foo'})
        expect(editor.getSnapshot().context.value).toEqual([
          empty,
          {
            ...foo,
            children: [{_type: 'span', _key: span, text: '', marks: []}],
          },
          bar,
        ])
      } else {
        if (action === 'unset') {
          editor.send({type: action, at: [{_key: first}, 'foo']})
        } else if (action === 'select') {
          editor.send({type: action, at})
          expect(engine.history.undos.length).toEqual(1)
          expect(editor.getSnapshot().context.selection).toEqual(at)
        } else {
          editor.send({type: action, decorator: 'strong', at})
          expect(editor.getSnapshot().context.selection).toEqual({
            anchor: caret,
            focus: caret,
            backward: false,
          })
        }
        expect(editor.getSnapshot().context.value).toEqual([empty, foo, bar])
      }
    })
  }

  test('Scenario: insert.text without an offset writes in the empty field at the caret', async () => {
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const block = keyGenerator()
    const span = keyGenerator()
    const ref = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={ref} />
        </>
      ),
    })
    const engine = ref.current!
    const {context} = engine.snapshot
    const foo = {
      _type: 'block',
      _key: block,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
    }
    context.value = [{_type: 'callout', _key: owner, content: []}, foo]
    const path = [{_key: owner}, 'content']
    context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    buildIndexMaps(context, {indexMap: engine.indexMap})
    editor.send({
      type: 'insert.text',
      at: [{_key: block}, 'children', {_key: span}],
      text: 'f',
    })
    const key = createTestKeyGenerator('edit')
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: owner,
        content: [
          {
            _type: 'block',
            _key: key(),
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: key(), text: 'f', marks: []}],
          },
        ],
      },
      foo,
    ])
  })

  for (const action of ['type', 'style', 'renamed block'] as const) {
    test(`Scenario: ${action} two containers deep uses the inner schema`, async () => {
      const keyGenerator = createTestKeyGenerator()
      const outer = keyGenerator()
      const inner = keyGenerator()
      const name = action === 'renamed block' ? 'paragraph' : 'block'
      const ref = createRef<PortableTextEditorEngine>()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [
                {
                  name: 'content',
                  type: 'array',
                  of: [
                    {type: 'callout'},
                    {type: 'block', name, styles: [{name: 'h1'}, {name: 'h2'}]},
                  ],
                },
              ],
            },
          ],
        }),
        children: (
          <>
            <NodePlugin nodes={[calloutContainer]} />
            <InternalEditorEngineRefPlugin ref={ref} />
          </>
        ),
      })
      const engine = ref.current!
      const {context} = engine.snapshot
      context.value = [
        {
          _type: 'callout',
          _key: outer,
          content: [{_type: 'callout', _key: inner, content: []}],
        },
      ]
      const path = [{_key: outer}, 'content', {_key: inner}, 'content']
      context.selection = {
        anchor: {path, offset: 0},
        focus: {path, offset: 0},
        backward: false,
      }
      context.keyGenerator = createTestKeyGenerator('edit')
      buildIndexMaps(context, {indexMap: engine.indexMap})
      if (action === 'style') {
        editor.send({type: 'style.toggle', style: 'h2'})
      } else {
        editor.send({type: 'insert.text', text: 'foo'})
      }
      const key = createTestKeyGenerator('edit')
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: outer,
          content: [
            {
              _type: 'callout',
              _key: inner,
              content: [
                {
                  _type: name,
                  _key: key(),
                  style: action === 'style' ? 'h2' : 'h1',
                  markDefs: [],
                  children: [
                    {
                      _type: 'span',
                      _key: key(),
                      text: action === 'style' ? '' : 'foo',
                      marks: [],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  }
})

describe('typing inside containers', () => {
  test('Scenario: Multi-character keyboard input inside a container lands in the container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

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
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    await userEvent.keyboard('hello')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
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
                  text: 'hello',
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

  test('Scenario: Typing in a children container emits only its nested text diff', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()

    const nestedPath1 = [
      {_key: calloutKey},
      'children',
      {_key: innerBlockKey},
      'children',
      {_key: innerSpanKey},
    ]

    const initialValue = [
      textBlock(fooKey, fooSpanKey, 'foo'),
      callout(calloutKey, innerBlockKey, innerSpanKey, 'inside'),
      textBlock(barKey, barSpanKey, 'bar'),
    ]
    const patches: Array<Patch> = []
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: childrenFieldSchemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={childrenFieldNodes} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const changePatch of event.patches) {
                  patches.push(changePatch)
                }
              }
            }}
          />
        </>
      ),
    })

    await vi.waitFor(() => {
      expect(locator.element().textContent).toEqual('fooinsidebar')
    })
    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: nestedPath1, offset: 3},
        focus: {path: nestedPath1, offset: 3},
      },
    })
    await userEvent.keyboard('x')
    await vi.waitFor(() => {
      expect(applyAll(initialValue, patches)).toEqual([
        {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          title: 'T',
          children: [
            {
              _type: 'block',
              _key: innerBlockKey,
              children: [
                {_type: 'span', _key: innerSpanKey, text: 'insxide', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(patches).toEqual([
        {
          type: 'diffMatchPatch',
          origin: 'local',
          path: [
            {_key: calloutKey},
            'children',
            {_key: innerBlockKey},
            'children',
            {_key: innerSpanKey},
            'text',
          ],
          value: '@@ -1,6 +1,7 @@\n ins\n+x\n ide\n',
        },
      ])
    })
  })
})

const renamedSchemaDefinition = defineSchema({
  inlineObjects: [{name: 'stock-ticker'}],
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

const unrenamedSchemaDefinition = defineSchema({
  inlineObjects: [{name: 'stock-ticker'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const renamedCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  of: [defineTextBlock({type: 'paragraph'})],
  render: ({attributes, children}) => (
    <div data-testid="callout" {...attributes}>
      {children}
    </div>
  ),
})

const unrenamedCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  of: [defineTextBlock({type: 'block'})],
  render: ({attributes, children}) => (
    <div data-testid="callout" {...attributes}>
      {children}
    </div>
  ),
})
describe('typing inside a container that renames its text block', () => {
  test('Scenario: Keyboard input lands in a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    await userEvent.keyboard('bar')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Keyboard input lands in an unrenamed text block in the same container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    await userEvent.keyboard('bar')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `insert.text` lands in a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({type: 'focus'})
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    editor.send({type: 'insert.text', text: 'bar'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `insert.text` lands in an unrenamed text block in the same container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({type: 'focus'})
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    editor.send({type: 'insert.text', text: 'bar'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

describe('caret correction in a container that renames its text block', () => {
  test('Scenario: An inline object ending a renamed text block gets a trailing span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineObjectKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({
      type: 'set',
      at: [{_key: containerKey}, 'content', {_key: blockKey}, 'children'],
      value: [
        {_type: 'span', _key: spanKey, text: 'foo', marks: []},
        {_type: 'stock-ticker', _key: inlineObjectKey},
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
                {_type: 'stock-ticker', _key: inlineObjectKey},
                {_type: 'span', _key: 'k6', text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: An inline object ending an unrenamed text block gets a trailing span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const inlineObjectKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({
      type: 'set',
      at: [{_key: containerKey}, 'content', {_key: blockKey}, 'children'],
      value: [
        {_type: 'span', _key: spanKey, text: 'foo', marks: []},
        {_type: 'stock-ticker', _key: inlineObjectKey},
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
                {_type: 'stock-ticker', _key: inlineObjectKey},
                {_type: 'span', _key: 'k6', text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Emptying the children of a renamed text block gets a span back', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({
      type: 'set',
      at: [{_key: containerKey}, 'content', {_key: blockKey}, 'children'],
      value: [],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Emptying the children of an unrenamed text block gets a span back', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="callout"]')).not.toEqual(
        null,
      )
    })

    editor.send({
      type: 'set',
      at: [{_key: containerKey}, 'content', {_key: blockKey}, 'children'],
      value: [],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

const renamedStyledSchemaDefinition = defineSchema({
  styles: [{name: 'normal'}, {name: 'h1'}],
  lists: [{name: 'bullet'}],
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

const unrenamedStyledSchemaDefinition = defineSchema({
  styles: [{name: 'normal'}, {name: 'h1'}],
  lists: [{name: 'bullet'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const rootRenamedStyledSchemaDefinition = defineSchema({
  block: {name: 'text'},
  styles: [{name: 'normal'}, {name: 'h1'}],
  lists: [{name: 'bullet'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

describe('toggling block props off in a container that renames its text block', () => {
  test('Scenario: `style.toggle` removes the active style of a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'style.toggle', style: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `style.toggle` removes the active style of an unrenamed text block in the same container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'style.toggle', style: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `style.toggle` removes the active style of a text block the root renames in a container whose field does not rename it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: rootRenamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'text',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'style.toggle', style: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'text',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `list item.toggle` removes the active list of a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'list item.toggle', listItem: 'bullet'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `list item.toggle` removes the active list of an unrenamed text block in the same container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'list item.toggle', listItem: 'bullet'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `list item.toggle` removes the active list of a text block the root renames in a container whose field does not rename it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: rootRenamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'text',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'list item.toggle', listItem: 'bullet'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'text',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

describe('Enter in an empty text block in a container that renames its text block', () => {
  test('Scenario: Enter in an empty renamed list item clears the list', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              children: [
                {_type: 'span', _key: secondSpanKey, text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

describe('setting a style in a container that renames its text block', () => {
  test('Scenario: `style.toggle` sets a style on a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'style.toggle', style: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `style.toggle` sets a style on an unrenamed text block in the same container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'style.toggle', style: 'h1'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: `list item.toggle` sets a list item on a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedStyledSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    editor.send({type: 'list item.toggle', listItem: 'bullet'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })
})

describe('moving the caret in a container that renames its text block', () => {
  test('Scenario: ArrowRight inside a renamed text block moves the caret one character', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{ArrowRight}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 1,
        },
        backward: false,
      })
    })
  })

  test('Scenario: ArrowRight at the end of a renamed text block moves the caret into the next one', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const firstSpanPath = [
      {_key: containerKey},
      'content',
      {_key: firstBlockKey},
      'children',
      {_key: firstSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: firstSpanPath, offset: 3},
        focus: {path: firstSpanPath, offset: 3},
      },
    })
    await userEvent.keyboard('{ArrowRight}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k3'},
            'children',
            {_key: 'k4'},
          ],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: Backspace inside a renamed text block removes one character', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'fo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Backspace over a selection across two renamed text blocks merges them', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: firstBlockKey},
            'children',
            {_key: firstSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: secondBlockKey},
            'children',
            {_key: secondSpanKey},
          ],
          offset: 1,
        },
      },
    })
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'far', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 1,
        },
        backward: false,
      })
    })
  })
})

describe('splitting a text block in a container that renames its text block', () => {
  test('Scenario: Enter at the end of a renamed text block adds a renamed text block after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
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

  test('Scenario: Enter at the start of a renamed text block adds a renamed text block before it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Enter in the middle of a renamed text block splits its text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'f', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k2', text: 'oo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Enter at the end of a renamed list item adds a renamed list item after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        lists: [{name: 'number'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {type: 'block', name: 'paragraph', lists: [{name: 'number'}]},
                ],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Enter then Backspace in a renamed text block restores the text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
      },
    })
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Enter over a selection inside a renamed text block replaces the selection with a split', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 6},
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k2', text: 'baz', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
  test('Scenario: Enter over a selection across two renamed text blocks splits between them', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: firstBlockKey},
            'children',
            {_key: firstSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: secondBlockKey},
            'children',
            {_key: secondSpanKey},
          ],
          offset: 1,
        },
      },
    })
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'f', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k2', text: 'ar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

const listsRenamedSchemaDefinition = defineSchema({
  lists: [{name: 'bullet'}, {name: 'number'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [
            {
              type: 'block',
              name: 'paragraph',
              lists: [{name: 'bullet'}, {name: 'number'}],
            },
          ],
        },
      ],
    },
  ],
})

const listsUnrenamedSchemaDefinition = defineSchema({
  lists: [{name: 'bullet'}, {name: 'number'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', lists: [{name: 'bullet'}, {name: 'number'}]}],
        },
      ],
    },
  ],
})

describe('list behaviors in a container that renames its text block', () => {
  test('Scenario: Backspace at the start of a block after an empty list item merges into the list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [{_type: 'span', _key: spanAKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: blockBKey,
              children: [
                {_type: 'span', _key: spanBKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 0,
        },
      },
    })
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k4', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Deleting from the start of a list item into another list item keeps the first list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'paragraph',
              _key: blockBKey,
              children: [
                {_type: 'span', _key: spanBKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 1,
        },
      },
    })
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'ar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Tab raises the level of a list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Tab}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Shift+Tab lowers the level of a list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks take the level of the list item they are inserted after in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'paragraph',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'bullet',
          level: 1,
        },
      ],
      placement: 'after',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks take the list type of the list item they are inserted after in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'paragraph',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      placement: 'after',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks keep their list type after an empty list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [{_type: 'span', _key: spanAKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'paragraph',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      placement: 'auto',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A list item is an active list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const editorRef: RefObject<PortableTextEditor | null> = createRef()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[renamedCalloutContainer]} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 1,
        },
      },
    })

    await vi.waitFor(() => {
      expect(
        PortableTextEditor.hasListStyle(editorRef.current!, 'bullet'),
      ).toBe(true)
    })
  })

  test('Scenario: Inserted blocks that start with a text block adjust the list items after it in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    const spanPath = [
      {_key: containerKey},
      'content',
      {_key: blockAKey},
      'children',
      {_key: spanAKey},
    ]

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'paragraph',
          _key: 'p0',
          children: [{_type: 'span', _key: 's0', text: 'intro', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'paragraph',
          _key: 'p1',
          children: [{_type: 'span', _key: 's1', text: 'one', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
        {
          _type: 'paragraph',
          _key: 'p2',
          children: [{_type: 'span', _key: 's2', text: 'two', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 2,
        },
        {
          _type: 'paragraph',
          _key: 'p3',
          children: [{_type: 'span', _key: 's3', text: 'outro', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'paragraph',
          _key: 'p4',
          children: [{_type: 'span', _key: 's4', text: 'after', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      placement: 'after',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'paragraph',
              _key: 'p0',
              children: [{_type: 'span', _key: 's0', text: 'intro', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'p1',
              children: [{_type: 'span', _key: 's1', text: 'one', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'paragraph',
              _key: 'p2',
              children: [{_type: 'span', _key: 's2', text: 'two', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 3,
            },
            {
              _type: 'paragraph',
              _key: 'p3',
              children: [{_type: 'span', _key: 's3', text: 'outro', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'p4',
              children: [{_type: 'span', _key: 's4', text: 'after', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A selection over a list item and a text block is not an active list item in a field that renames the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const editorRef: RefObject<PortableTextEditor | null> = createRef()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'paragraph',
              _key: blockBKey,
              children: [
                {_type: 'span', _key: spanBKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[renamedCalloutContainer]} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 2,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection?.focus.offset).toBe(2)
    })
    expect(PortableTextEditor.hasListStyle(editorRef.current!, 'bullet')).toBe(
      false,
    )
  })

  test('Scenario: Backspace at the start of a block after an empty list item merges into the list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [{_type: 'span', _key: spanAKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'block',
              _key: blockBKey,
              children: [
                {_type: 'span', _key: spanBKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 0,
        },
      },
    })
    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k7',
              children: [{_type: 'span', _key: 'k4', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Deleting from the start of a list item into another list item keeps the first list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'block',
              _key: blockBKey,
              children: [
                {_type: 'span', _key: spanBKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockBKey},
            'children',
            {_key: spanBKey},
          ],
          offset: 1,
        },
      },
    })
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'ar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Tab raises the level of a list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Tab}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Shift+Tab lowers the level of a list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks take the level of the list item they are inserted after in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'block',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'bullet',
          level: 1,
        },
      ],
      placement: 'after',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 2,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks take the list type of the list item they are inserted after in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'block',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      placement: 'after',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Inserted list blocks keep their list type after an empty list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const insertedBlockKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [{_type: 'span', _key: spanAKey, text: '', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
      },
    })
    editor.send({
      type: 'insert.blocks',
      blocks: [
        {
          _type: 'block',
          _key: insertedBlockKey,
          children: [
            {_type: 'span', _key: insertedSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      placement: 'auto',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 0,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        },
      ])
    })
  })

  test('Scenario: A list item is an active list item in a field that keeps the text block name', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const editorRef: RefObject<PortableTextEditor | null> = createRef()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listsUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: blockAKey,
              children: [
                {_type: 'span', _key: spanAKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[unrenamedCalloutContainer]} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockAKey},
            'children',
            {_key: spanAKey},
          ],
          offset: 1,
        },
      },
    })

    await vi.waitFor(() => {
      expect(
        PortableTextEditor.hasListStyle(editorRef.current!, 'bullet'),
      ).toBe(true)
    })
  })
})

function textBlock(blockKey: string, spanKey: string, text: string) {
  return {
    _type: 'block',
    _key: blockKey,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}

function callout(key: string, blockKey: string, spanKey: string, text: string) {
  return {
    _type: 'callout',
    _key: key,
    title: 'T',
    children: [textBlock(blockKey, spanKey, text)],
  }
}
