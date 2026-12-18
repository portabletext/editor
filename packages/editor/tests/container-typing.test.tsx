import {applyAll, type Patch} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {raise} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {buildIndexMaps} from '../src/internal-utils/build-index-maps'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {getFocusTextBlock} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'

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

describe('edits at empty container field points', () => {
  test('Scenario: Selecting a real span from an empty field records history', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const block = keyGenerator()
    const span = keyGenerator()
    const value = [
      {_type: 'callout', _key: owner, content: []},
      {
        _type: 'block',
        _key: block,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = value
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    const point = {path: [{_key: block}, 'children', {_key: span}], offset: 3}

    editor.send({type: 'select', at: {anchor: point, focus: point}})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k1'}, 'children', {_key: 'k2'}], offset: 3},
      focus: {path: [{_key: 'k1'}, 'children', {_key: 'k2'}], offset: 3},
      backward: false,
    })
    expect(current.history.undos.length).toEqual(1)
  })

  test('Scenario: Typing two containers deep uses the inner schema', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const outer = keyGenerator()
    const inner = keyGenerator()
    const seen: unknown[] = []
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
                  {
                    type: 'block',
                    name: 'block',
                    styles: [{name: 'normal'}, {name: 'h1'}],
                  },
                ],
              },
            ],
          },
        ],
      }),
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  const block = getFocusTextBlock(snapshot)
                  seen.push(block?.node)
                  return false
                },
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: outer}, 'content', {_key: inner}, 'content']
    current.snapshot.context.value = [
      {
        _key: outer,
        _type: 'callout',
        content: [{_key: inner, _type: 'callout', content: []}],
      },
    ]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(seen).toEqual([
      {
        _key: 'k4',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'k0',
        _type: 'callout',
        content: [
          {
            _key: 'k1',
            _type: 'callout',
            content: [
              {
                _key: 'k4',
                _type: 'block',
                style: 'normal',
                markDefs: [],
                children: [
                  {
                    _type: 'span',
                    _key: 'k5',
                    text: 'foo',
                    marks: [],
                  },
                ],
              },
            ],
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
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 3,
      },
      focus: {
        path: [
          {_key: 'k0'},
          'content',
          {_key: 'k1'},
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 3,
      },
      backward: false,
    })
  })

  test('Scenario: Setting a style two containers deep uses the inner schema', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const outer = keyGenerator()
    const inner = keyGenerator()
    const seen: unknown[] = []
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
                  {
                    type: 'block',
                    name: 'block',
                    styles: [{name: 'normal'}, {name: 'h1'}],
                  },
                ],
              },
            ],
          },
        ],
      }),
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  const block = getFocusTextBlock(snapshot)
                  seen.push(block?.node)
                  return block ?? false
                },
                actions: [
                  (_, block) => [
                    raise({
                      type: 'block.set',
                      at: block.path,
                      props: {style: 'h1'},
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: outer}, 'content', {_key: inner}, 'content']
    current.snapshot.context.value = [
      {
        _key: outer,
        _type: 'callout',
        content: [{_key: inner, _type: 'callout', content: []}],
      },
    ]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(seen).toEqual([
      {
        _key: 'k4',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'k0',
        _type: 'callout',
        content: [
          {
            _key: 'k1',
            _type: 'callout',
            content: [
              {
                _key: 'k4',
                _type: 'block',
                style: 'h1',
                markDefs: [],
                children: [
                  {
                    _type: 'span',
                    _key: 'k5',
                    text: '',
                    marks: [],
                  },
                ],
              },
            ],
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
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: 'k0'},
          'content',
          {_key: 'k1'},
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 0,
      },
      backward: false,
    })
  })

  test('Scenario: Typing two containers deep uses the renamed block and its default style', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const outer = keyGenerator()
    const inner = keyGenerator()
    const seen: unknown[] = []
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
                  {
                    type: 'block',
                    name: 'paragraph',
                    styles: [{name: 'h1'}],
                  },
                ],
              },
            ],
          },
        ],
      }),
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  const block = getFocusTextBlock(snapshot)
                  seen.push(block?.node)
                  return false
                },
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: outer}, 'content', {_key: inner}, 'content']
    current.snapshot.context.value = [
      {
        _key: outer,
        _type: 'callout',
        content: [{_key: inner, _type: 'callout', content: []}],
      },
    ]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(seen).toEqual([
      {
        _key: 'k4',
        _type: 'paragraph',
        style: 'h1',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'k0',
        _type: 'callout',
        content: [
          {
            _key: 'k1',
            _type: 'callout',
            content: [
              {
                _key: 'k4',
                _type: 'paragraph',
                style: 'h1',
                markDefs: [],
                children: [
                  {
                    _type: 'span',
                    _key: 'k5',
                    text: 'foo',
                    marks: [],
                  },
                ],
              },
            ],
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
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 3,
      },
      focus: {
        path: [
          {_key: 'k0'},
          'content',
          {_key: 'k1'},
          'content',
          {_key: 'k4'},
          'children',
          {_key: 'k5'},
        ],
        offset: 3,
      },
      backward: false,
    })
  })

  test('Scenario: Missing content is replaced only on the first write', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const seen: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [{_key: owner, _type: 'callout', content: []}],
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    seen.push(getFocusTextBlock(snapshot)?.node)
                    return []
                  },
                ],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = [{_type: 'callout', _key: owner}]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0'},
    ])
    expect(seen).toEqual([
      {
        _type: 'block',
        _key: 'k5',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
      },
    ])
    editor.send({type: 'insert.text', text: 'foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'k0',
        content: [
          {
            _type: 'block',
            _key: 'k7',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k8', text: 'foo', marks: []}],
          },
        ],
      },
    ])
  })

  test('Scenario: Scalar content is replaced only on the first write', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const seen: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [{_key: owner, _type: 'callout', content: []}],
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    seen.push(getFocusTextBlock(snapshot)?.node)
                    return []
                  },
                ],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = [
      {_type: 'callout', _key: owner, content: 'bar'},
    ]
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: 'bar'},
    ])
    expect(seen).toEqual([
      {
        _type: 'block',
        _key: 'k5',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
      },
    ])
    editor.send({type: 'insert.text', text: 'foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'k0',
        content: [
          {
            _type: 'block',
            _key: 'k7',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k8', text: 'foo', marks: []}],
          },
        ],
      },
    ])
  })

  test('Scenario: Explicit formatting in another field does not move the caret or fill its field', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const first = keyGenerator()
    const second = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const caret = [{_key: first}, 'content']
    const path = [{_key: second}, 'body']
    current.snapshot.context.value = [
      {_type: 'callout', _key: first, content: []},
      {_type: 'note', _key: second, body: []},
    ]
    current.snapshot.context.selection = {
      anchor: {path: caret, offset: 0},
      focus: {path: caret, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({
      type: 'decorator.toggle',
      decorator: 'em',
      at: {
        anchor: {path, offset: 0},
        focus: {path, offset: 0},
        backward: false,
      },
    })
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
      {
        _type: 'note',
        _key: 'k1',
        body: [
          {
            _type: 'block',
            _key: 'k4',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k5', text: '', marks: ['em']}],
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
      backward: false,
    })
  })

  test('Scenario: Raised edits in different empty fields share one undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const first = keyGenerator()
    const second = keyGenerator()
    const next = [{_key: second}, 'content']
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {_type: 'callout', _key: first, content: []},
        {_type: 'callout', _key: second, content: []},
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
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
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'k0',
        content: [
          {
            _type: 'block',
            _key: 'k8',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k9', text: 'foo', marks: []}],
          },
        ],
      },
      {
        _type: 'callout',
        _key: 'k1',
        content: [
          {
            _type: 'block',
            _key: 'k10',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k11', text: 'bar', marks: []}],
          },
        ],
      },
    ])
    expect(current.history.undos.length).toEqual(1)
  })

  test('Scenario: Moving a block elsewhere leaves the empty container untouched', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const first = keyGenerator()
    const second = keyGenerator()
    const value = [
      {_type: 'callout', _key: owner, content: []},
      {
        _type: 'block',
        _key: first,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
        ],
      },
      {
        _type: 'block',
        _key: second,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = value
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'move.block', at: [{_key: first}], to: [{_key: second}]})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
      },
      {
        _type: 'block',
        _key: 'k1',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
      },
    ])
  })

  test('Scenario: set does not populate an unrelated empty field', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const block = keyGenerator()
    const span = keyGenerator()
    const value = [
      {_type: 'callout', _key: owner, content: []},
      {
        _type: 'block',
        _key: block,

        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = value
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})

    editor.send({type: 'set', at: [{_key: block}, 'foo'], value: 'bar'})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
      {
        _type: 'block',
        _key: 'k1',
        style: 'normal',
        markDefs: [],
        foo: 'bar',
        children: [
          {
            _type: 'span',
            _key: 'k2',
            text: 'foo',
            marks: [],
          },
        ],
      },
    ])
  })

  test('Scenario: unset does not populate an unrelated empty field', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const block = keyGenerator()
    const span = keyGenerator()
    const value = [
      {_type: 'callout', _key: owner, content: []},
      {
        _type: 'block',
        _key: block,
        foo: 'bar',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = value
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})

    editor.send({type: 'unset', at: [{_key: block}, 'foo']})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
      {
        _type: 'block',
        _key: 'k1',
        style: 'normal',
        markDefs: [],

        children: [
          {
            _type: 'span',
            _key: 'k2',
            text: 'foo',
            marks: [],
          },
        ],
      },
    ])
  })

  test('Scenario: remove.text does not populate an unrelated empty field', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const keyGenerator = createTestKeyGenerator()
    const owner = keyGenerator()
    const block = keyGenerator()
    const span = keyGenerator()
    const value = [
      {_type: 'callout', _key: owner, content: []},
      {
        _type: 'block',
        _key: block,

        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[calloutContainer]} />
          <InternalEditorEngineRefPlugin ref={engine} />
        </>
      ),
    })
    const current = engine.current!
    const path = [{_key: owner}, 'content']
    current.snapshot.context.value = value
    current.snapshot.context.selection = {
      anchor: {path, offset: 0},
      focus: {path, offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    const at = [{_key: block}, 'children', {_key: span}]
    editor.send({type: 'remove.text', at, offset: 0, text: 'foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
      {
        _type: 'block',
        _key: 'k1',
        style: 'normal',
        markDefs: [],

        children: [
          {
            _type: 'span',
            _key: 'k2',
            text: '',
            marks: [],
          },
        ],
      },
    ])
  })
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
