import {compileSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type EditorEmittedEvent} from '../src'
import type {Path} from '../src/engine/interfaces/path'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor, syncDOMCaret} from '../src/test/vitest'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'

describe('event.set', () => {
  test('Scenario: set on a block property', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          style: 'normal',
          children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
          markDefs: [],
        },
      ],
    })

    editor.send({type: 'set', at: [{_key: 'b0'}, 'style'], value: 'h1'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'h1',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ])
  })

  test('Scenario: undo a set on a block property', async () => {
    const initialValue = [
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      initialValue,
    })

    editor.send({type: 'set', at: [{_key: 'b0'}, 'style'], value: 'h1'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'h1',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })

  test('Scenario: undo a set that creates a new block property', async () => {
    const initialValue = [
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}],
      }),
      initialValue,
    })

    editor.send({type: 'set', at: [{_key: 'b0'}, 'listItem'], value: 'bullet'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })

  test('Scenario: undo a set on a markDef property', async () => {
    const initialValue = [
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: ['m0']}],
        markDefs: [{_key: 'm0', _type: 'link', href: 'https://a.com'}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue,
    })

    editor.send({
      type: 'set',
      at: [{_key: 'b0'}, 'markDefs', {_key: 'm0'}, 'href'],
      value: 'https://b.com',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: ['m0']}],
        markDefs: [{_key: 'm0', _type: 'link', href: 'https://b.com'}],
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })

  test('Scenario: undo a full-block replacement', async () => {
    const initialValue = [
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({}),
      initialValue,
    })

    editor.send({
      type: 'set',
      at: [{_key: 'b0'}],
      value: {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's1', _type: 'span', text: 'NEW', marks: []}],
        markDefs: [],
      },
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's1', _type: 'span', text: 'NEW', marks: []}],
        markDefs: [],
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })

  test('Scenario: undo a root-level value replacement', async () => {
    const initialValue = [
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's0', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
      },
    ]
    const replacement = [
      {
        _key: 'b1',
        _type: 'block',
        style: 'normal',
        children: [{_key: 's1', _type: 'span', text: 'NEW', marks: []}],
        markDefs: [],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({}),
      initialValue,
    })

    editor.send({type: 'set', at: [], value: replacement})

    expect(editor.getSnapshot().context.value).toEqual(replacement)

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })

  test("Scenario: undo a set of a container's children array to []", async () => {
    const initialValue = [
      {
        _key: 't0',
        _type: 'table',
        rows: [
          {
            _key: 'r0',
            _type: 'row',
            cells: [
              {
                _key: 'c0',
                _type: 'cell',
                content: [
                  {
                    _key: 'b0',
                    _type: 'block',
                    style: 'normal',
                    children: [
                      {_key: 's0', _type: 'span', text: 'foo', marks: []},
                    ],
                    markDefs: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({
        blockObjects: [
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
      }),
      initialValue,
    })

    editor.send({
      type: 'set',
      at: [{_key: 't0'}, 'rows', {_key: 'r0'}, 'cells'],
      value: [],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 't0',
        _type: 'table',
        rows: [{_key: 'r0', _type: 'row', cells: []}],
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(initialValue)
  })
})

describe.each([
  {depth: 'at the root', wrap: atRoot},
  {depth: 'inside a callout', wrap: inCallout},
  {depth: 'inside a callout inside a callout', wrap: inNestedCallout},
  {depth: 'inside a field with its own sub-schema', wrap: inNote},
])('event.set $depth', ({wrap}) => {
  test("Scenario: set on a block's children shrinking the caret's span clamps the caret to the new text length", async () => {
    const keyGenerator = createTestKeyGenerator()
    const {wrapValue, prefix} = wrap(keyGenerator)
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const blockPath = [...prefix, {_key: blockKey}]
    const spanPath = [...blockPath, 'children', {_key: spanKey}]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: nestingSchemaDefinition,
      initialValue: wrapValue([block(blockKey, spanKey, 'foobarbaz')]),
      children: <NodePlugin nodes={nestingContainers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 6},
        focus: {path: spanPath, offset: 6},
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: spanPath, offset: 6},
      focus: {path: spanPath, offset: 6},
      backward: false,
    })

    editor.send({
      type: 'set',
      at: [...blockPath, 'children'],
      value: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
    })

    expect(editor.getSnapshot().context.value).toEqual(
      wrapValue([block(blockKey, spanKey, 'foo')]),
    )

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 3},
      backward: false,
    })
  })
})

describe('event.set of a block array at the root', () => {
  test('Scenario: removing the first block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: barSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(barKey, barSpanKey, 'xbar'),
        block(bazKey, bazSpanKey, 'baz'),
      ])
    })
  })
  test('Scenario: a remote set removing the first block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'set',
          path: [],
          value: [
            {
              _type: 'block',
              _key: barKey,
              children: [
                {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: bazKey,
              children: [
                {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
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
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: barSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(barKey, barSpanKey, 'xbar'),
        block(bazKey, bazSpanKey, 'baz'),
      ])
    })
  })
  test('Scenario: removing the middle block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: barSpanPath, offset: 2},
        focus: {path: barSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 2},
        focus: {path: barSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(fooKey, fooSpanKey, 'foo'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 0},
        focus: {path: bazSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(fooKey, fooSpanKey, 'foo'),
        block(bazKey, bazSpanKey, 'xbaz'),
      ])
    })
  })
  test('Scenario: removing the last block moves the caret to the end of the previous block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: bazSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 1},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 3},
        focus: {path: barSpanPath, offset: 3},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'barx'),
      ])
    })
  })
  test('Scenario: removing the last two blocks with the caret in the first of them moves the caret to the end of the block before them', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: barSpanPath, offset: 1},
        focus: {path: barSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 1},
        focus: {path: barSpanPath, offset: 1},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [block(fooKey, fooSpanKey, 'foo')],
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: fooSpanPath, offset: 3},
      focus: {path: fooSpanPath, offset: 3},
      backward: false,
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(fooKey, fooSpanKey, 'foox'),
      ])
    })
  })
  test('Scenario: removing the first two blocks with the caret in the first of them moves the caret to the start of the block after them', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: fooSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: fooSpanPath, offset: 1},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [block(bazKey, bazSpanKey, 'baz')],
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: bazSpanPath, offset: 0},
      focus: {path: bazSpanPath, offset: 0},
      backward: false,
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(bazKey, bazSpanKey, 'xbaz'),
      ])
    })
  })
  test('Scenario: replacing every block puts the caret at the start of the first new block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const newBlock1Key = keyGenerator()
    const newSpan1Key = keyGenerator()
    const newBlock2Key = keyGenerator()
    const newSpan2Key = keyGenerator()
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const newSpan1Path = [{_key: newBlock1Key}, 'children', {_key: newSpan1Key}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: barSpanPath, offset: 1},
        focus: {path: barSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 1},
        focus: {path: barSpanPath, offset: 1},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(newBlock1Key, newSpan1Key, 'new1'),
        block(newBlock2Key, newSpan2Key, 'new2'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: newSpan1Path, offset: 0},
        focus: {path: newSpan1Path, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(newBlock1Key, newSpan1Key, 'xnew1'),
        block(newBlock2Key, newSpan2Key, 'new2'),
      ])
    })
  })
})

describe('event.set of a block array inside a callout', () => {
  test('Scenario: removing the first block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: fooKey},
      'children',
      {_key: fooSpanKey},
    ]
    const barSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: barKey},
      'children',
      {_key: barSpanKey},
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(barKey, barSpanKey, 'bar'),
            block(bazKey, bazSpanKey, 'baz'),
          ],
        },
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [{_key: calloutKey}, 'content'],
      value: [
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: barSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(barKey, barSpanKey, 'xbar'),
            block(bazKey, bazSpanKey, 'baz'),
          ],
        },
      ])
    })
  })
  test('Scenario: removing the middle block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const barSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: barKey},
      'children',
      {_key: barSpanKey},
    ]
    const bazSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: bazKey},
      'children',
      {_key: bazSpanKey},
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(barKey, barSpanKey, 'bar'),
            block(bazKey, bazSpanKey, 'baz'),
          ],
        },
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: barSpanPath, offset: 2},
        focus: {path: barSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 2},
        focus: {path: barSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [{_key: calloutKey}, 'content'],
      value: [
        block(fooKey, fooSpanKey, 'foo'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 0},
        focus: {path: bazSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(bazKey, bazSpanKey, 'xbaz'),
          ],
        },
      ])
    })
  })
  test('Scenario: removing the last block moves the caret to the end of the previous block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const barSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: barKey},
      'children',
      {_key: barSpanKey},
    ]
    const bazSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: bazKey},
      'children',
      {_key: bazSpanKey},
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(barKey, barSpanKey, 'bar'),
            block(bazKey, bazSpanKey, 'baz'),
          ],
        },
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: bazSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 1},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [{_key: calloutKey}, 'content'],
      value: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 3},
        focus: {path: barSpanPath, offset: 3},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(barKey, barSpanKey, 'barx'),
          ],
        },
      ])
    })
  })
})

describe('event.set of a block array inside a table cell', () => {
  test('Scenario: removing the first block moves the caret to the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: fooKey},
      'children',
      {_key: fooSpanKey},
    ]
    const barSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: barKey},
      'children',
      {_key: barSpanKey},
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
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
                    block(fooKey, fooSpanKey, 'foo'),
                    block(barKey, barSpanKey, 'bar'),
                    block(bazKey, bazSpanKey, 'baz'),
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
        'content',
      ],
      value: [
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: barSpanPath, offset: 0},
        backward: false,
      })
    })

    await syncDOMCaret(editor)
    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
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
                    block(barKey, barSpanKey, 'xbar'),
                    block(bazKey, bazSpanKey, 'baz'),
                  ],
                },
              ],
            },
          ],
        },
      ])
    })
  })
})

describe('event.set of a block array under a range', () => {
  test('Scenario: removing the block one end of a forward range is in at the root keeps the other end', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const newKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(newKey, newSpanKey, 'new'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: bazSpanPath, offset: 2},
        backward: false,
      })
    })

    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(newKey, newSpanKey, 'new'),
        block(bazKey, bazSpanKey, 'xz'),
      ])
    })
  })

  test('Scenario: removing the block one end of a backward range is in at the root keeps the other end', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const newKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        block(fooKey, fooSpanKey, 'foo'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: bazSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 1},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 2},
        focus: {path: fooSpanPath, offset: 1},
        backward: true,
      })
    })

    editor.send({
      type: 'set',
      at: [],
      value: [
        block(newKey, newSpanKey, 'new'),
        block(barKey, barSpanKey, 'bar'),
        block(bazKey, bazSpanKey, 'baz'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: bazSpanPath, offset: 2},
        focus: {path: barSpanPath, offset: 0},
        backward: true,
      })
    })

    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(newKey, newSpanKey, 'new'),
        block(bazKey, bazSpanKey, 'xz'),
      ])
    })
  })

  test('Scenario: removing the block one end of a forward range is in inside a callout keeps the end outside the callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const newKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const fooSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: fooKey},
      'children',
      {_key: fooSpanKey},
    ]
    const barSpanPath = [
      {_key: calloutKey},
      'content',
      {_key: barKey},
      'children',
      {_key: barSpanKey},
    ]
    const bazSpanPath = [{_key: bazKey}, 'children', {_key: bazSpanKey}]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: removalSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(fooKey, fooSpanKey, 'foo'),
            block(barKey, barSpanKey, 'bar'),
          ],
        },
        block(bazKey, bazSpanKey, 'baz'),
      ],
      children: <NodePlugin nodes={removalContainers} />,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 2},
      },
    })
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: bazSpanPath, offset: 2},
        backward: false,
      })
    })

    editor.send({
      type: 'set',
      at: [{_key: calloutKey}, 'content'],
      value: [
        block(newKey, newSpanKey, 'new'),
        block(barKey, barSpanKey, 'bar'),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: barSpanPath, offset: 0},
        focus: {path: bazSpanPath, offset: 2},
        backward: false,
      })
    })

    await userEvent.keyboard('x')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            block(newKey, newSpanKey, 'new'),
            block(barKey, barSpanKey, 'x'),
          ],
        },
        block(bazKey, bazSpanKey, 'z'),
      ])
    })
  })
})

const nestingSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'callout'}],
        },
      ],
    },
    {
      name: 'note',
      fields: [
        {
          name: 'body',
          type: 'array',
          of: [
            {
              type: 'block',
              styles: [{name: 'normal'}, {name: 'h1'}],
              decorators: [{name: 'em'}],
            },
          ],
        },
      ],
    },
  ],
})

const nestingContainers = [
  defineContainer({type: 'callout', arrayField: 'content'}),
  defineContainer({type: 'note', arrayField: 'body'}),
]

const removalSchemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image'},
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}],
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
                          of: [{type: 'block'}, {type: 'image'}],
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

const removalContainers = [
  defineContainer({type: 'callout', arrayField: 'content'}),
  defineContainer({type: 'table', arrayField: 'rows'}),
  defineContainer({type: 'row', arrayField: 'cells'}),
  defineContainer({type: 'cell', arrayField: 'content'}),
]

type Wrap = (keyGenerator: () => string) => {
  wrapValue: (blocks: Array<PortableTextBlock>) => Array<PortableTextBlock>
  prefix: Path
}

function atRoot(): ReturnType<Wrap> {
  return {wrapValue: (blocks) => blocks, prefix: []}
}

function inCallout(keyGenerator: () => string): ReturnType<Wrap> {
  const calloutKey = keyGenerator()

  return {
    wrapValue: (blocks) => [
      {_type: 'callout', _key: calloutKey, content: blocks},
    ],
    prefix: [{_key: calloutKey}, 'content'],
  }
}

function inNestedCallout(keyGenerator: () => string): ReturnType<Wrap> {
  const outerKey = keyGenerator()
  const innerKey = keyGenerator()

  return {
    wrapValue: (blocks) => [
      {
        _type: 'callout',
        _key: outerKey,
        content: [{_type: 'callout', _key: innerKey, content: blocks}],
      },
    ],
    prefix: [{_key: outerKey}, 'content', {_key: innerKey}, 'content'],
  }
}

function inNote(keyGenerator: () => string): ReturnType<Wrap> {
  const noteKey = keyGenerator()

  return {
    wrapValue: (blocks) => [{_type: 'note', _key: noteKey, body: blocks}],
    prefix: [{_key: noteKey}, 'body'],
  }
}

function block(
  blockKey: string,
  spanKey: string,
  text: string,
): PortableTextBlock {
  return {
    _type: compileSchema(nestingSchemaDefinition).block.name,
    _key: blockKey,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}

describe('event.set with a compact path at the root', () => {
  test('Scenario: `set` at a compact span path (indexed) changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'set', at: [0, 0, 'text'], value: 'baz'})
    editor.send({
      type: 'set',
      at: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: 'baz',
            inverse: {
              type: 'set',
              path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
              value: 'bar',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'baz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event.set with a compact path inside a callout', () => {
  test('Scenario: `set` at a compact span path (indexed) changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'set', at: [0, 'content', 0, 0, 'text'], value: 'baz'})
    editor.send({
      type: 'set',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
        'text',
      ],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
            inverse: {
              type: 'set',
              path: [
                {_key: 'c0'},
                'content',
                {_key: 'b1'},
                'children',
                {_key: 's1'},
                'text',
              ],
              value: 'bar',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'baz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event.set with a compact path inside a callout inside a callout', () => {
  test('Scenario: `set` at a compact span path (indexed) changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'set',
      at: [0, 'content', 0, 'content', 0, 0, 'text'],
      value: 'baz',
    })
    editor.send({
      type: 'set',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
        'text',
      ],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
            inverse: {
              type: 'set',
              path: [
                {_key: 'c0'},
                'content',
                {_key: 'c1'},
                'content',
                {_key: 'b1'},
                'children',
                {_key: 's1'},
                'text',
              ],
              value: 'bar',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [{_type: 'span', _key: 's1', text: 'baz', marks: []}],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event.set with a compact path inside a field with its own sub-schema', () => {
  test('Scenario: `set` at a compact span path (indexed) changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'set', at: [0, 'body', 0, 0, 'text'], value: 'baz'})
    editor.send({
      type: 'set',
      at: [
        {_key: 'n0'},
        'body',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
        'text',
      ],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
            inverse: {
              type: 'set',
              path: [
                {_key: 'n0'},
                'body',
                {_key: 'b1'},
                'children',
                {_key: 's1'},
                'text',
              ],
              value: 'bar',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'baz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

const propertyDataSchemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image', fields: [{name: 'data', type: 'object'}]},
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}],
        },
      ],
    },
  ],
})

describe('event.set with a path into an array inside an array at the root', () => {
  test('Scenario: `set` at a path into an array inside an array sets the value there', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: propertyDataSchemaDefinition,
      initialValue: [
        {_type: 'image', _key: 'i0', data: {matrix: [[{text: 'foo'}]]}},
      ],
      children: (
        <>
          <NodePlugin
            nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'set',
      at: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
      value: 'bar',
    })
    editor.send({
      type: 'set',
      at: [{_key: 'i0'}, 'data', 'caption'],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
            value: 'bar',
            inverse: {
              type: 'set',
              path: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
              value: 'foo',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
            value: 'bar',
          },
        ],
      },
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [{_key: 'i0'}, 'data', 'caption'],
            value: 'baz',
            inverse: {type: 'unset', path: [{_key: 'i0'}, 'data', 'caption']},
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [{_key: 'i0'}, 'data', 'caption'],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'image',
        _key: 'i0',
        data: {matrix: [[{text: 'bar'}]], caption: 'baz'},
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event.set with a path into an array inside an array inside a callout', () => {
  test('Scenario: `set` at a path into an array inside an array sets the value there', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: propertyDataSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {_type: 'image', _key: 'i0', data: {matrix: [[{text: 'foo'}]]}},
          ],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'set',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'i0'},
        'data',
        'matrix',
        0,
        0,
        'text',
      ],
      value: 'bar',
    })
    editor.send({
      type: 'set',
      at: [{_key: 'c0'}, 'content', {_key: 'i0'}, 'data', 'caption'],
      value: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'i0'},
              'data',
              'matrix',
              0,
              0,
              'text',
            ],
            value: 'bar',
            inverse: {
              type: 'set',
              path: [
                {_key: 'c0'},
                'content',
                {_key: 'i0'},
                'data',
                'matrix',
                0,
                0,
                'text',
              ],
              value: 'foo',
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'i0'},
              'data',
              'matrix',
              0,
              0,
              'text',
            ],
            value: 'bar',
          },
        ],
      },
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'set',
            path: [{_key: 'c0'}, 'content', {_key: 'i0'}, 'data', 'caption'],
            value: 'baz',
            inverse: {
              type: 'unset',
              path: [{_key: 'c0'}, 'content', {_key: 'i0'}, 'data', 'caption'],
            },
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'set',
            path: [{_key: 'c0'}, 'content', {_key: 'i0'}, 'data', 'caption'],
            value: 'baz',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'image',
            _key: 'i0',
            data: {matrix: [[{text: 'bar'}]], caption: 'baz'},
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event.set with an index path into a string', () => {
  test("Scenario: `set` at an index into a block's `style` changes nothing", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change') {
              events.push(event)
            }
          }}
        />
      ),
    })

    editor.send({
      type: 'set',
      at: [{_key: blockKey}, 'style', 0, 0],
      value: 'h1',
    })

    expect({
      events,
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      events: [],
      value: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      consoleErrors: [],
    })
  })
})
