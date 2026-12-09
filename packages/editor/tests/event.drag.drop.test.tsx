import {createTestKeyGenerator} from '@portabletext/test'
import {assert, describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema} from '../src'
import {converterPortableText} from '../src/converters/converter.portable-text'
import {safeParse} from '../src/internal-utils/safe-json'
import {NodePlugin} from '../src/plugins/plugin.node'
import {
  defineBlockObject,
  defineContainer,
} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

describe('event.drag.drop', () => {
  test('Scenario: dragstart on an inline object drags only the inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const barKey = keyGenerator()

    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: []},
            {_type: 'stock-ticker', _key: stockTickerKey, symbol: 'AAPL'},
            {_key: barKey, _type: 'span', text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    await userEvent.click(locator)

    // Unlike the other drag scenarios in this file, this one dispatches a
    // real DOM `dragstart` rather than sending a hand-built `position`. The
    // wire payload it produces is the observable proof of what the
    // dragstart handler decided to carry.
    const draggableElement = locator
      .element()
      .querySelector('[data-pt-inline="object"] [draggable="true"]')
    assert(draggableElement, 'Expected the inline object to have a drag source')

    const rect = draggableElement.getBoundingClientRect()
    const dataTransfer = new DataTransfer()
    draggableElement.dispatchEvent(
      new DragEvent('dragstart', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }),
    )

    await vi.waitFor(() => {
      const ptData = dataTransfer.getData('application/x-portable-text')
      const blocks = safeParse(ptData)
      expect(blocks).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_type: 'stock-ticker', _key: stockTickerKey, symbol: 'AAPL'},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: dropping an inline object inside another text block moves the inline without duplicating its surrounding text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const barKey = keyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: sourceBlockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: []},
            {_type: 'stock-ticker', _key: stockTickerKey, symbol: 'AAPL'},
            {_key: barKey, _type: 'span', text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: destBlockKey,
          _type: 'block',
          children: [
            {_key: destSpanKey, _type: 'span', text: 'baz', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    const stockTickerSelection = {
      anchor: {
        path: [{_key: sourceBlockKey}, 'children', {_key: stockTickerKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: sourceBlockKey}, 'children', {_key: stockTickerKey}],
        offset: 0,
      },
    }

    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {
          ...editor.getSnapshot().context,
          selection: stockTickerSelection,
        },
      },
      event: {
        type: 'serialize',
        originEvent: 'drag.dragstart',
      },
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }

    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: stockTickerSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: sourceBlockKey,
          _type: 'block',
          children: [{_key: fooKey, _type: 'span', text: 'foobar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: destBlockKey,
          _type: 'block',
          children: [
            {_key: 'k8', _type: 'span', text: '', marks: []},
            {_key: stockTickerKey, _type: 'stock-ticker', symbol: 'AAPL'},
            {_key: 'k9', _type: 'span', text: 'baz', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: dropping an inline object selects it at the destination, not the caret after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const barKey = keyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: sourceBlockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: []},
            {_type: 'stock-ticker', _key: stockTickerKey, symbol: 'AAPL'},
            {_key: barKey, _type: 'span', text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: destBlockKey,
          _type: 'block',
          children: [
            {_key: destSpanKey, _type: 'span', text: 'baz', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    const stockTickerSelection = {
      anchor: {
        path: [{_key: sourceBlockKey}, 'children', {_key: stockTickerKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: sourceBlockKey}, 'children', {_key: stockTickerKey}],
        offset: 0,
      },
    }

    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {
          ...editor.getSnapshot().context,
          selection: stockTickerSelection,
        },
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: stockTickerSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
        },
      },
    })

    // The moved inline object keeps its `_key`. After the drop, the selection
    // should be collapsed on the object itself (path ending at the object's
    // key), mirroring what inserting an inline object does, not on the span
    // that follows it.
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: destBlockKey}, 'children', {_key: stockTickerKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: destBlockKey}, 'children', {_key: stockTickerKey}],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: dropping a text range ending on an inline object preserves the default destination selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const barKey = keyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: sourceBlockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: []},
            {_type: 'stock-ticker', _key: stockTickerKey, symbol: 'AAPL'},
            {_key: barKey, _type: 'span', text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: destBlockKey,
          _type: 'block',
          children: [
            {_key: destSpanKey, _type: 'span', text: 'baz', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    // A text range spanning "foo" through the inline object — the focus
    // lands on the inline object but the drag is a range, not a single
    // object move.
    const rangeSelection = {
      anchor: {
        path: [{_key: sourceBlockKey}, 'children', {_key: fooKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: sourceBlockKey}, 'children', {_key: stockTickerKey}],
        offset: 0,
      },
    }

    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {
          ...editor.getSnapshot().context,
          selection: rangeSelection,
        },
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: rangeSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
            offset: 0,
          },
        },
      },
    })

    // The drop should keep `insert.blocks`' default selection at the start of
    // the destination span, not collapse onto the moved inline object's path.
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: Dragging inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTicketKey = keyGenerator()
    const barKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {
              _key: fooKey,
              _type: 'span',
              text: 'foo',
              marks: [],
            },
            {
              _type: 'stock-ticker',
              _key: stockTicketKey,
              symbol: 'AAPL',
            },
            {
              _key: barKey,
              _type: 'span',
              text: 'bar',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    const stockTickerSelection = {
      anchor: {
        path: [{_key: blockKey}, 'children', {_key: stockTicketKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: blockKey}, 'children', {_key: stockTicketKey}],
        offset: 0,
      },
    }

    await userEvent.click(locator)
    editor.send({type: 'select', at: stockTickerSelection})

    await vi.waitFor(() => {
      const selection = editor.getSnapshot().context.selection
      expect(selection).toEqual({
        ...stockTickerSelection,
        backward: false,
      })
    })

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {
        type: 'serialize',
        originEvent: 'drag.dragstart',
      },
    })

    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }

    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {
        dataTransfer,
      },
      dragOrigin: {selection: stockTickerSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: barKey}],
            offset: 3,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: barKey}],
            offset: 3,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foobar', marks: []},
            {_key: stockTicketKey, _type: 'stock-ticker', symbol: 'AAPL'},
            {_key: 'k7', _type: 'span', text: '', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Dragging block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'foo bar baz'}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {
        path: [{_key: imageKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: imageKey}],
        offset: 0,
      },
    }

    await userEvent.click(locator)
    editor.send({type: 'select', at: imageSelection})

    await vi.waitFor(() => {
      const selection = editor.getSnapshot().context.selection
      expect(selection).toEqual({
        ...imageSelection,
        backward: false,
      })
    })

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {
        type: 'serialize',
        originEvent: 'drag.dragstart',
      },
    })

    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }

    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {
        dataTransfer,
      },
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 0,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'foo bar baz'}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Dragging a block-object between cells of a multi-row table moves it (does not duplicate)', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const row1Key = keyGenerator()
    const r1c1Key = keyGenerator()
    const r1c1BlockKey = keyGenerator()
    const r1c1SpanKey = keyGenerator()
    const r1c2Key = keyGenerator()
    const r1c2BlockKey = keyGenerator()
    const r1c2SpanKey = keyGenerator()
    const r1c3Key = keyGenerator()
    const r1c3BlockKey = keyGenerator()
    const r1c3SpanKey = keyGenerator()
    const row2Key = keyGenerator()
    const r2c1Key = keyGenerator()
    const r2c1BlockKey = keyGenerator()
    const r2c1SpanKey = keyGenerator()
    const r2c2Key = keyGenerator()
    const imageKey = keyGenerator()
    const r2c3Key = keyGenerator()
    const r2c3BlockKey = keyGenerator()
    const r2c3SpanKey = keyGenerator()

    const emptyTextBlock = (blockKey: string, spanKey: string) => ({
      _key: blockKey,
      _type: 'block' as const,
      style: 'normal',
      markDefs: [],
      children: [{_key: spanKey, _type: 'span', text: '', marks: []}],
    })

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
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
      }),
      initialValue: [
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: row1Key,
              _type: 'row',
              cells: [
                {
                  _key: r1c1Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c1BlockKey, r1c1SpanKey)],
                },
                {
                  _key: r1c2Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c2BlockKey, r1c2SpanKey)],
                },
                {
                  _key: r1c3Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c3BlockKey, r1c3SpanKey)],
                },
              ],
            },
            {
              _key: row2Key,
              _type: 'row',
              cells: [
                {
                  _key: r2c1Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r2c1BlockKey, r2c1SpanKey)],
                },
                {
                  _key: r2c2Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: imageKey,
                      _type: 'image',
                      src: 'https://example.com/image.jpg',
                    },
                  ],
                },
                {
                  _key: r2c3Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r2c3BlockKey, r2c3SpanKey)],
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
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
              of: [
                defineContainer({
                  type: 'row',
                  arrayField: 'cells',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                  of: [
                    defineContainer({
                      type: 'cell',
                      arrayField: 'content',
                      render: ({attributes, children}) => (
                        <div {...attributes}>{children}</div>
                      ),
                    }),
                  ],
                }),
              ],
            }),
          ]}
        />
      ),
    })

    const imagePath = [
      {_key: tableKey},
      'rows',
      {_key: row2Key},
      'cells',
      {_key: r2c2Key},
      'content',
      {_key: imageKey},
    ]
    const imageSelection = {
      anchor: {path: imagePath, offset: 0},
      focus: {path: imagePath, offset: 0},
    }

    await userEvent.click(locator)
    editor.send({type: 'select', at: imageSelection})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        ...imageSelection,
        backward: false,
      })
    })

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [
      {_key: tableKey},
      'rows',
      {_key: row2Key},
      'cells',
      {_key: r2c3Key},
      'content',
      {_key: r2c3BlockKey},
      'children',
      {_key: r2c3SpanKey},
    ]
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: dropPath, offset: 0},
          focus: {path: dropPath, offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      // After the drop, the image lives in the destination cell. The source
      // cell holds an engine-inserted empty placeholder block. All other
      // cells are unchanged.
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: row1Key,
              _type: 'row',
              cells: [
                {
                  _key: r1c1Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c1BlockKey, r1c1SpanKey)],
                },
                {
                  _key: r1c2Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c2BlockKey, r1c2SpanKey)],
                },
                {
                  _key: r1c3Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r1c3BlockKey, r1c3SpanKey)],
                },
              ],
            },
            {
              _key: row2Key,
              _type: 'row',
              cells: [
                {
                  _key: r2c1Key,
                  _type: 'cell',
                  content: [emptyTextBlock(r2c1BlockKey, r2c1SpanKey)],
                },
                {
                  _key: r2c2Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: 'k22',
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_key: 'k23', _type: 'span', text: '', marks: []},
                      ],
                    },
                  ],
                },
                {
                  _key: r2c3Key,
                  _type: 'cell',
                  content: [
                    emptyTextBlock(r2c3BlockKey, r2c3SpanKey),
                    {
                      _key: imageKey,
                      _type: 'image',
                      src: 'https://example.com/image.jpg',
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

  test('Scenario: Dragging a multi-block selection (text + image + text) inside a cell drags the whole selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const c1Key = keyGenerator()
    const c1b1Key = keyGenerator()
    const c1b1SpanKey = keyGenerator()
    const c1ImageKey = keyGenerator()
    const c1b2Key = keyGenerator()
    const c1b2SpanKey = keyGenerator()
    const c2Key = keyGenerator()
    const c2BlockKey = keyGenerator()
    const c2SpanKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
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
      }),
      initialValue: [
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: c1Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: c1b1Key,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: c1b1SpanKey,
                          _type: 'span',
                          text: 'foo',
                          marks: [],
                        },
                      ],
                    },
                    {
                      _key: c1ImageKey,
                      _type: 'image',
                      src: 'https://example.com/image.jpg',
                    },
                    {
                      _key: c1b2Key,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: c1b2SpanKey,
                          _type: 'span',
                          text: 'bar',
                          marks: [],
                        },
                      ],
                    },
                  ],
                },
                {
                  _key: c2Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: c2BlockKey,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_key: c2SpanKey, _type: 'span', text: '', marks: []},
                      ],
                    },
                  ],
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
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
              of: [
                defineContainer({
                  type: 'row',
                  arrayField: 'cells',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                  of: [
                    defineContainer({
                      type: 'cell',
                      arrayField: 'content',
                      render: ({attributes, children}) => (
                        <div {...attributes}>{children}</div>
                      ),
                    }),
                  ],
                }),
              ],
            }),
          ]}
        />
      ),
    })

    // Selection spans all three blocks inside cell 1: from the start of
    // `foo` to the end of `bar`.
    const c1b1SpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: c1Key},
      'content',
      {_key: c1b1Key},
      'children',
      {_key: c1b1SpanKey},
    ]
    const c1b2SpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: c1Key},
      'content',
      {_key: c1b2Key},
      'children',
      {_key: c1b2SpanKey},
    ]
    const selection = {
      anchor: {path: c1b1SpanPath, offset: 0},
      focus: {path: c1b2SpanPath, offset: 3},
    }

    await userEvent.click(locator)
    editor.send({type: 'select', at: selection})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        ...selection,
        backward: false,
      })
    })

    // Drag handle is the image: `dragOrigin.selection` is collapsed on the
    // image. This mirrors the DOM dragstart event when the user grabs the
    // image while a multi-block selection is active.
    const imagePath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: c1Key},
      'content',
      {_key: c1ImageKey},
    ]
    const imageOriginSelection = {
      anchor: {path: imagePath, offset: 0},
      focus: {path: imagePath, offset: 0},
    }

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: c2Key},
      'content',
      {_key: c2BlockKey},
      'children',
      {_key: c2SpanKey},
    ]
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageOriginSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: dropPath, offset: 0},
          focus: {path: dropPath, offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      const value = editor.getSnapshot().context.value
      const rows = (
        value[0] as unknown as {
          rows: Array<{cells: Array<{content: Array<{_type: string}>}>}>
        }
      ).rows
      const cell1Content = rows[0]!.cells[0]!.content
      const cell2Content = rows[0]!.cells[1]!.content

      // Cell 1 should be left with a single empty placeholder block: the
      // text+image+text selection was dragged out wholesale.
      expect(cell1Content.length).toBe(1)
      expect(cell1Content[0]?._type).toBe('block')

      // Cell 2 should hold its original empty placeholder followed by the
      // three dragged blocks in order.
      expect(cell2Content.map((b) => b._type)).toEqual([
        'block',
        'block',
        'image',
        'block',
      ])
    })
  })

  test('Scenario: dragging a block-object into a cell whose schema also lists the same _type as an inline-object stays a block, not an inline', async () => {
    const keyGenerator = createTestKeyGenerator()
    const rootBlockKey = keyGenerator()
    const rootSpanKey = keyGenerator()
    const rootImageKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const cellBlockKey = keyGenerator()
    const cellSpanKey = keyGenerator()

    const imageLeaf = defineBlockObject({type: 'image'})
    const cellContainer = defineContainer({
      type: 'cell',
      arrayField: 'content',
      of: [imageLeaf],
    })
    const rowContainer = defineContainer({
      type: 'row',
      arrayField: 'cells',
      of: [cellContainer],
    })
    const tableContainer = defineContainer({
      type: 'table',
      arrayField: 'rows',
      of: [rowContainer],
    })

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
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
                                of: [
                                  {type: 'block'},
                                  {
                                    type: 'object',
                                    name: 'image',
                                    fields: [{name: 'src', type: 'string'}],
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
          },
        ],
        inlineObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: rootBlockKey,
          _type: 'block',
          children: [
            {_key: rootSpanKey, _type: 'span', text: 'foo', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: rootImageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      children: [
                        {
                          _key: cellSpanKey,
                          _type: 'span',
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
      children: <NodePlugin nodes={[tableContainer]} />,
    })

    const imageSelection = {
      anchor: {path: [{_key: rootImageKey}], offset: 0},
      focus: {path: [{_key: rootImageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const cellSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: cellBlockKey},
      'children',
      {_key: cellSpanKey},
    ]
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: cellSpanPath, offset: 0},
          focus: {path: cellSpanPath, offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: rootBlockKey,
          _type: 'block',
          children: [
            {_key: rootSpanKey, _type: 'span', text: 'foo', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: rootImageKey,
                      _type: 'image',
                      src: 'https://example.com/image.jpg',
                    },
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      children: [
                        {_key: cellSpanKey, _type: 'span', text: '', marks: []},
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

  test('Scenario: Dropping block image onto inline object inserts as block, not inline', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const barKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
        inlineObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: []},
            {
              _type: 'image',
              _key: stockTickerKey,
              src: 'https://example.com/inline.jpg',
            },
            {_key: barKey, _type: 'span', text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/block.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {
        path: [{_key: imageKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: imageKey}],
        offset: 0,
      },
    }

    await userEvent.click(locator)
    editor.send({type: 'select', at: imageSelection})

    await vi.waitFor(() => {
      const selection = editor.getSnapshot().context.selection
      expect(selection).toEqual({
        ...imageSelection,
        backward: false,
      })
    })

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {
        type: 'serialize',
        originEvent: 'drag.dragstart',
      },
    })

    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }

    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {
        dataTransfer,
      },
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
            offset: 0,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/block.jpg',
        },
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: fooKey, _type: 'span', marks: [], text: 'foo'},
            {
              _key: stockTickerKey,
              _type: 'image',
              src: 'https://example.com/inline.jpg',
            },
            {_key: barKey, _type: 'span', marks: [], text: 'bar'},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })
  test('Scenario: Dragging a type the destination cell rejects leaves the source and destination untouched', async () => {
    const keyGenerator = createTestKeyGenerator()
    const videoKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const cellBlockKey = keyGenerator()
    const cellSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'video', fields: [{name: 'src', type: 'string'}]},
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
      initialValue: [
        {_key: videoKey, _type: 'video', src: 'https://example.com/v.mp4'},
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: cellSpanKey,
                          _type: 'span',
                          text: 'foobar',
                          marks: [],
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
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'table',
              arrayField: 'rows',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
              of: [
                defineContainer({
                  type: 'row',
                  arrayField: 'cells',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                  of: [
                    defineContainer({
                      type: 'cell',
                      arrayField: 'content',
                      render: ({attributes, children}) => (
                        <div {...attributes}>{children}</div>
                      ),
                    }),
                  ],
                }),
              ],
            }),
          ]}
        />
      ),
    })

    const videoSelection = {
      anchor: {path: [{_key: videoKey}], offset: 0},
      focus: {path: [{_key: videoKey}], offset: 0},
    }
    editor.send({type: 'select', at: videoSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const cellSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: cellBlockKey},
      'children',
      {_key: cellSpanKey},
    ]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: videoSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: cellSpanPath, offset: 3},
          focus: {path: cellSpanPath, offset: 3},
        },
      },
    })

    // The video block's type isn't accepted anywhere in the cell's
    // sub-schema (which only accepts `block`), so the fitted payload is
    // empty: neither the source nor the destination change. A no-op has
    // no observable settle signal, so a real edit provides the anchor:
    // once its text lands, any change the drop had caused would be
    // visible too.
    editor.send({
      type: 'select',
      at: {
        anchor: {path: cellSpanPath, offset: 6},
        focus: {path: cellSpanPath, offset: 6},
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: videoKey, _type: 'video', src: 'https://example.com/v.mp4'},
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: cellSpanKey,
                          _type: 'span',
                          text: 'foobar!',
                          marks: [],
                        },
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
  test('Scenario: Dropping a whole block object on an outer container chrome whose first child container rejects it leaves the source and destination untouched', async () => {
    const keyGenerator = createTestKeyGenerator()
    const widgetKey = keyGenerator()
    const outerKey = keyGenerator()
    const innerKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()

    const innerContainer = defineContainer({
      type: 'inner',
      arrayField: 'content',
      render: ({attributes, children}) => <div {...attributes}>{children}</div>,
    })
    const outerContainer = defineContainer({
      type: 'outer',
      arrayField: 'content',
      of: [innerContainer, defineBlockObject({type: 'widget'})],
      render: ({attributes, children}) => <div {...attributes}>{children}</div>,
    })

    const widget = {
      _key: widgetKey,
      _type: 'widget',
      src: 'https://example.com/w.png',
    }
    const outer = {
      _key: outerKey,
      _type: 'outer',
      content: [
        {
          _key: innerKey,
          _type: 'inner',
          content: [
            {
              _key: innerBlockKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: innerSpanKey, _type: 'span', text: 'foo', marks: []},
              ],
            },
          ],
        },
      ],
    }

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'widget', fields: [{name: 'src', type: 'string'}]},
          {
            name: 'outer',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'inner',
                    fields: [
                      {
                        name: 'content',
                        type: 'array',
                        of: [{type: 'block'}],
                      },
                    ],
                  },
                  {type: 'widget'},
                ],
              },
            ],
          },
        ],
      }),
      initialValue: [widget, outer],
      children: <NodePlugin nodes={[outerContainer]} />,
    })

    const widgetSelection = {
      anchor: {path: [{_key: widgetKey}], offset: 0},
      focus: {path: [{_key: widgetKey}], offset: 0},
    }
    editor.send({type: 'select', at: widgetSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: widgetSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: outerKey}], offset: 0},
          focus: {path: [{_key: outerKey}], offset: 0},
        },
      },
    })

    // The chrome drop names `outer`, but the blocks would land in the
    // array of its first child, `inner`, which only accepts text blocks.
    // So nothing moves. A no-op has no observable settle signal, so a real
    // edit provides the anchor: once its text lands, any change the drop
    // had caused would be visible too.
    const innerSpanPath = [
      {_key: outerKey},
      'content',
      {_key: innerKey},
      'content',
      {_key: innerBlockKey},
      'children',
      {_key: innerSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: innerSpanPath, offset: 3},
        focus: {path: innerSpanPath, offset: 3},
      },
    })
    editor.send({type: 'insert.text', text: '!'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        widget,
        {
          _key: outerKey,
          _type: 'outer',
          content: [
            {
              _key: innerKey,
              _type: 'inner',
              content: [
                {
                  _key: innerBlockKey,
                  _type: 'block',
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {
                      _key: innerSpanKey,
                      _type: 'span',
                      text: 'foo!',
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
  })

  test('Scenario: Dropping an entire block-object mid-text splits the paragraph at the drop point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: dropPath, offset: 3},
          focus: {path: dropPath, offset: 3},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: 'k6',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k5', _type: 'span', text: 'bar', marks: []}],
        },
      ])
    })
  })

  test('Scenario: Dropping at the very start of a non-empty text block snaps before it without splitting', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: dropPath, offset: 0},
          focus: {path: dropPath, offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
      ])
    })
  })

  test('Scenario: Dropping at the very end of a non-empty text block snaps after it without splitting', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: dropPath, offset: 6},
          focus: {path: dropPath, offset: 6},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ])
    })
  })

  test('Scenario: Dropping onto a void block snaps before or after it without splitting', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageAKey = keyGenerator()
    const imageBKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: imageAKey,
          _type: 'image',
          src: 'https://example.com/a.jpg',
        },
        {
          _key: imageBKey,
          _type: 'image',
          src: 'https://example.com/b.jpg',
        },
      ],
    })

    const dragSelection = {
      anchor: {path: [{_key: imageAKey}], offset: 0},
      focus: {path: [{_key: imageAKey}], offset: 0},
    }
    editor.send({type: 'select', at: dragSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: [{_key: imageBKey}], offset: 0},
          focus: {path: [{_key: imageBKey}], offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: imageBKey,
          _type: 'image',
          src: 'https://example.com/b.jpg',
        },
        {
          _key: imageAKey,
          _type: 'image',
          src: 'https://example.com/a.jpg',
        },
      ])
    })
  })

  test('Scenario: Dropping with an expanded whole-block fallback position snaps without touching the hovered block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    // Mirrors the whole-block fallback `getEventPosition` builds when it
    // can't resolve a caret from the DOM event: an expanded range spanning
    // the hovered block's start to end, not a collapsed point.
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 6,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
      ])
    })
  })

  test('Scenario: Undoing a splitting drop restores the pre-drop value in one step', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foobar', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const initialValue = editor.getSnapshot().context.value

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: dropPath, offset: 3},
          focus: {path: dropPath, offset: 3},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).not.toEqual(initialValue)
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })
  })

  test('Scenario: Dragging an image into a table cell mid-line splits the cell text line', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const cellBlockKey = keyGenerator()
    const cellSpanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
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
      }),
      initialValue: [
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: cellSpanKey,
                          _type: 'span',
                          text: 'foobar',
                          marks: [],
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
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'table',
              arrayField: 'rows',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
              of: [
                defineContainer({
                  type: 'row',
                  arrayField: 'cells',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                  of: [
                    defineContainer({
                      type: 'cell',
                      arrayField: 'content',
                      render: ({attributes, children}) => (
                        <div {...attributes}>{children}</div>
                      ),
                    }),
                  ],
                }),
              ],
            }),
          ]}
        />
      ),
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const cellSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: cellBlockKey},
      'children',
      {_key: cellSpanKey},
    ]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: cellSpanPath, offset: 3},
          focus: {path: cellSpanPath, offset: 3},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: tableKey,
          _type: 'table',
          rows: [
            {
              _key: rowKey,
              _type: 'row',
              cells: [
                {
                  _key: cellKey,
                  _type: 'cell',
                  content: [
                    {
                      _key: cellBlockKey,
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _key: cellSpanKey,
                          _type: 'span',
                          text: 'foo',
                          marks: [],
                        },
                      ],
                    },
                    {
                      _key: imageKey,
                      _type: 'image',
                      src: 'https://example.com/image.jpg',
                    },
                    {
                      _key: 'k9',
                      _type: 'block',
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_key: 'k8', _type: 'span', text: 'bar', marks: []},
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

  test('Scenario: Dragging a multi-block selection (text, image, text) dropped mid-paragraph splits like a paste would', async () => {
    const keyGenerator = createTestKeyGenerator()
    const textAKey = keyGenerator()
    const textASpanKey = keyGenerator()
    const imageKey = keyGenerator()
    const textBKey = keyGenerator()
    const textBSpanKey = keyGenerator()
    const destKey = keyGenerator()
    const destSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: textAKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: textASpanKey, _type: 'span', text: 'foo', marks: []},
          ],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: textBKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: textBSpanKey, _type: 'span', text: 'bar', marks: []},
          ],
        },
        {
          _key: destKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: destSpanKey, _type: 'span', text: 'hello world', marks: []},
          ],
        },
      ],
    })

    // `isSelectingEntireBlocks` treats a selection spanning a text block's
    // full text, an entire block object, and another text block's full text
    // as an entire-blocks drag, same as selecting all three with the mouse.
    const dragSelection = {
      anchor: {
        path: [{_key: textAKey}, 'children', {_key: textASpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: textBKey}, 'children', {_key: textBSpanKey}],
        offset: 3,
      },
    }
    editor.send({type: 'select', at: dragSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    const dropPath = [{_key: destKey}, 'children', {_key: destSpanKey}]

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'start',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: dropPath, offset: 5},
          focus: {path: dropPath, offset: 5},
        },
      },
    })

    await vi.waitFor(() => {
      // The split reuses the same merge machinery as a multi-block paste at
      // this position: the text before the caret ("hello") keeps the
      // destination block's own keys and absorbs the first dragged text
      // block's content, the block object keeps its own key in the middle,
      // and the text after the caret (" world") is absorbed into the last
      // dragged text block, which keeps its own key.
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: destKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: destSpanKey, _type: 'span', text: 'hellofoo', marks: []},
          ],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
        {
          _key: textBKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: textBSpanKey, _type: 'span', text: 'bar world', marks: []},
          ],
        },
      ])
    })
  })

  // The drop payload travels through `dataTransfer`, serialized at
  // `dragstart`, while the source deletion re-resolves against the document
  // at drop time. A remote edit landing mid-drag falls in that gap: the
  // scenarios below assert that the drop reflects the post-edit document.
  // The first is `test.fails`: a drop whose whole drag origin was removed
  // remotely still re-inserts the dragstart-era payload.
  test.fails('Scenario: a remotely deleted block does not reappear when its drag is dropped', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => {
      const calls = consoleError.mock.calls
      consoleError.mockRestore()
      expect(calls).toEqual([
        [
          new Error(
            'Performing "delete" failed due to: Unable to delete without a selection',
          ),
        ],
      ])
    })
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
    })

    const imageSelection = {
      anchor: {path: [{_key: imageKey}], offset: 0},
      focus: {path: [{_key: imageKey}], offset: 0},
    }
    editor.send({type: 'select', at: imageSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    editor.send({
      type: 'apply',
      patches: [{type: 'unset', path: [{_key: imageKey}], origin: 'remote'}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
      ])
    })

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: imageSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 3,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 3,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
      ])
    })
  })

  test('Scenario: dropping a multi-block drag keeps remote deletions and edits made mid-drag', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const quxBlockKey = keyGenerator()
    const quxSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {
          _key: barBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: barSpanKey, _type: 'span', text: 'bar', marks: []}],
        },
        {
          _key: bazBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: bazSpanKey, _type: 'span', text: 'baz', marks: []}],
        },
        {
          _key: quxBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: quxSpanKey, _type: 'span', text: 'qux', marks: []}],
        },
      ],
    })

    const dragSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
        offset: 3,
      },
    }
    editor.send({type: 'select', at: dragSelection})

    const json = converterPortableText.serialize({
      snapshot: editor.getSnapshot(),
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (json.type === 'serialization.failure') {
      assert.fail(json.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(json.mimeType, json.data)

    // Mid-drag, a remote peer deletes `bar` and types into `foo`.
    editor.send({
      type: 'apply',
      patches: [
        {type: 'unset', path: [{_key: barBlockKey}], origin: 'remote'},
        {
          type: 'set',
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}, 'text'],
          value: 'foox',
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: fooBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: fooSpanKey, _type: 'span', text: 'foox', marks: []},
          ],
        },
        {
          _key: bazBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: bazSpanKey, _type: 'span', text: 'baz', marks: []}],
        },
        {
          _key: quxBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: quxSpanKey, _type: 'span', text: 'qux', marks: []}],
        },
      ])
    })

    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [{_key: quxBlockKey}, 'children', {_key: quxSpanKey}],
            offset: 3,
          },
          focus: {
            path: [{_key: quxBlockKey}, 'children', {_key: quxSpanKey}],
            offset: 3,
          },
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: quxBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: quxSpanKey, _type: 'span', text: 'qux', marks: []}],
        },
        {
          _key: fooBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: fooSpanKey, _type: 'span', text: 'foox', marks: []},
          ],
        },
        {
          _key: bazBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: bazSpanKey, _type: 'span', text: 'baz', marks: []}],
        },
      ])
    })
  })

  test('Scenario: dragging a whole text block at root keeps the fields and marks the schema does not declare', async () => {
    const keyGenerator = createTestKeyGenerator()
    const linkKey = keyGenerator()
    const alienLinkKey = keyGenerator()
    const richKey = keyGenerator()
    const fooKey = keyGenerator()
    const barKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazKey = keyGenerator()
    const alienChildKey = keyGenerator()
    const quxKey = keyGenerator()
    const plainKey = keyGenerator()
    const plainSpanKey = keyGenerator()

    const rich = {
      _key: richKey,
      _type: 'block',
      style: 'alien',
      listItem: 'alien',
      extra: 'x',
      markDefs: [
        {_key: linkKey, _type: 'link', extra: 'x'},
        {_key: alienLinkKey, _type: 'alien-link', extra: 'x'},
      ],
      children: [
        {_key: fooKey, _type: 'span', text: 'foo', marks: [], extra: 'x'},
        {
          _key: barKey,
          _type: 'span',
          text: 'bar',
          marks: [linkKey, 'alien', alienLinkKey],
          extra: 'x',
        },
        {_key: mentionKey, _type: 'mention', extra: 'x'},
        {_key: bazKey, _type: 'span', text: 'baz', marks: [], extra: 'x'},
        {
          _key: alienChildKey,
          _type: 'alien-inline',
          text: 'qux',
          marks: [],
          extra: 'x',
        },
        {_key: quxKey, _type: 'span', text: 'qux', marks: [], extra: 'x'},
      ],
    }
    const plain = {
      _key: plainKey,
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{_key: plainSpanKey, _type: 'span', text: 'foo', marks: []}],
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link'}],
        inlineObjects: [{name: 'mention'}],
      }),
      initialValue: [rich, plain],
    })

    await userEvent.click(locator)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([rich, plain])
    })

    const dragSelection = {
      anchor: {path: [{_key: richKey}, 'children', {_key: fooKey}], offset: 0},
      focus: {path: [{_key: richKey}, 'children', {_key: quxKey}], offset: 3},
    }
    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {...editor.getSnapshot().context, selection: dragSelection},
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    const dropPoint = {
      path: [{_key: plainKey}, 'children', {_key: plainSpanKey}],
      offset: 3,
    }
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {anchor: dropPoint, focus: dropPoint},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([plain, rich])
    })
  })

  test('Scenario: dragging a whole block object at root keeps the fields the schema does not declare', async () => {
    const keyGenerator = createTestKeyGenerator()
    const widgetKey = keyGenerator()
    const plainKey = keyGenerator()
    const plainSpanKey = keyGenerator()

    const widget = {
      _key: widgetKey,
      _type: 'widget',
      style: 'alien',
      listItem: 'alien',
      extra: 'x',
    }
    const plain = {
      _key: plainKey,
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{_key: plainSpanKey, _type: 'span', text: 'foo', marks: []}],
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'widget'}],
      }),
      initialValue: [widget, plain],
    })

    await userEvent.click(locator)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([widget, plain])
    })

    const dragSelection = {
      anchor: {path: [{_key: widgetKey}], offset: 0},
      focus: {path: [{_key: widgetKey}], offset: 0},
    }
    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {...editor.getSnapshot().context, selection: dragSelection},
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    const dropPoint = {
      path: [{_key: plainKey}, 'children', {_key: plainSpanKey}],
      offset: 3,
    }
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {anchor: dropPoint, focus: dropPoint},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([plain, widget])
    })
  })

  test('Scenario: dragging a whole callout keeps the fields its own type and its content do not declare', async () => {
    const keyGenerator = createTestKeyGenerator()
    const linkKey = keyGenerator()
    const calloutKey = keyGenerator()
    const richKey = keyGenerator()
    const fooKey = keyGenerator()
    const barKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazKey = keyGenerator()
    const widgetKey = keyGenerator()
    const alienContentKey = keyGenerator()
    const plainKey = keyGenerator()
    const plainSpanKey = keyGenerator()

    const callout = {
      _key: calloutKey,
      _type: 'callout',
      style: 'alien',
      listItem: 'alien',
      extra: 'x',
      content: [
        {
          _key: richKey,
          _type: 'block',
          style: 'alien',
          listItem: 'alien',
          extra: 'x',
          markDefs: [{_key: linkKey, _type: 'link', extra: 'x'}],
          children: [
            {_key: fooKey, _type: 'span', text: 'foo', marks: [], extra: 'x'},
            {
              _key: barKey,
              _type: 'span',
              text: 'bar',
              marks: [linkKey],
              extra: 'x',
            },
            {_key: mentionKey, _type: 'mention', extra: 'x'},
            {_key: bazKey, _type: 'span', text: 'baz', marks: [], extra: 'x'},
          ],
        },
        {_key: widgetKey, _type: 'widget', extra: 'x'},
        {_key: alienContentKey, _type: 'alien-content', extra: 'x'},
      ],
    }
    const plain = {
      _key: plainKey,
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{_key: plainSpanKey, _type: 'span', text: 'foo', marks: []}],
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link'}],
        inlineObjects: [{name: 'mention'}],
        blockObjects: [
          {name: 'widget'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'widget'}],
              },
            ],
          },
        ],
      }),
      initialValue: [callout, plain],
      children: (
        <NodePlugin
          nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
        />
      ),
    })

    await userEvent.click(locator)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([callout, plain])
    })

    const dragSelection = {
      anchor: {path: [{_key: calloutKey}], offset: 0},
      focus: {path: [{_key: calloutKey}], offset: 0},
    }
    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {...editor.getSnapshot().context, selection: dragSelection},
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    const dropPoint = {
      path: [{_key: plainKey}, 'children', {_key: plainSpanKey}],
      offset: 3,
    }
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {anchor: dropPoint, focus: dropPoint},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([plain, callout])
    })
  })

  test('Scenario: dragging a whole text block inside a callout keeps the fields the schema does not declare and one undo restores the pre-drop value', async () => {
    const keyGenerator = createTestKeyGenerator()
    const linkKey = keyGenerator()
    const calloutKey = keyGenerator()
    const richKey = keyGenerator()
    const fooKey = keyGenerator()
    const barKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazKey = keyGenerator()
    const plainKey = keyGenerator()
    const plainSpanKey = keyGenerator()

    const rich = {
      _key: richKey,
      _type: 'block',
      style: 'alien',
      listItem: 'alien',
      extra: 'x',
      markDefs: [{_key: linkKey, _type: 'link', extra: 'x'}],
      children: [
        {_key: fooKey, _type: 'span', text: 'foo', marks: [], extra: 'x'},
        {
          _key: barKey,
          _type: 'span',
          text: 'bar',
          marks: [linkKey],
          extra: 'x',
        },
        {_key: mentionKey, _type: 'mention', extra: 'x'},
        {_key: bazKey, _type: 'span', text: 'baz', marks: [], extra: 'x'},
      ],
    }
    const plain = {
      _key: plainKey,
      _type: 'block',
      style: 'normal',
      markDefs: [],
      children: [{_key: plainSpanKey, _type: 'span', text: 'foo', marks: []}],
    }
    const callout = {
      _key: calloutKey,
      _type: 'callout',
      content: [rich, plain],
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link'}],
        inlineObjects: [{name: 'mention'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [callout],
      children: (
        <NodePlugin
          nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
        />
      ),
    })

    await userEvent.click(locator)
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([callout])
    })

    const richPath = [{_key: calloutKey}, 'content', {_key: richKey}]
    const dragSelection = {
      anchor: {path: [...richPath, 'children', {_key: fooKey}], offset: 0},
      focus: {path: [...richPath, 'children', {_key: bazKey}], offset: 3},
    }
    const serialized = converterPortableText.serialize({
      snapshot: {
        ...editor.getSnapshot(),
        context: {...editor.getSnapshot().context, selection: dragSelection},
      },
      event: {type: 'serialize', originEvent: 'drag.dragstart'},
    })
    if (serialized.type === 'serialization.failure') {
      assert.fail(serialized.reason)
    }
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(serialized.mimeType, serialized.data)

    const dropPoint = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: plainKey},
        'children',
        {_key: plainSpanKey},
      ],
      offset: 3,
    }
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {selection: dragSelection},
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {anchor: dropPoint, focus: dropPoint},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: calloutKey, _type: 'callout', content: [plain, rich]},
      ])
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([callout])
    })
  })

  describe('self-drop semantics', () => {
    test('Scenario: collapsed drop inside expanded drag origin is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: spanKey, _type: 'span', text: 'foobar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
      }
      const dropSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'end',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        ...dragSelection,
        backward: false,
      })
    })

    test('Scenario: collapsed drop at start edge of expanded drag origin is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: spanKey, _type: 'span', text: 'foobar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      }
      const dropSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'start',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        ...dragSelection,
        backward: false,
      })
    })

    test('Scenario: collapsed drop at end edge of expanded drag origin is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: spanKey, _type: 'span', text: 'foobar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      }
      const dropSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'end',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        ...dragSelection,
        backward: false,
      })
    })

    test('Scenario: drop onto block-object inside drag origin is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKeyA = keyGenerator()
      const spanKeyA = keyGenerator()
      const imageKey = keyGenerator()
      const blockKeyB = keyGenerator()
      const spanKeyB = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {name: 'image', fields: [{name: 'src', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _key: blockKeyA,
            _type: 'block',
            children: [{_key: spanKeyA, _type: 'span', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: imageKey,
            _type: 'image',
            src: 'https://example.com/image.jpg',
          },
          {
            _key: blockKeyB,
            _type: 'block',
            children: [{_key: spanKeyB, _type: 'span', text: 'bar', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKeyA}, 'children', {_key: spanKeyA}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKeyB}, 'children', {_key: spanKeyB}],
          offset: 3,
        },
      }
      const dropSelection = {
        anchor: {path: [{_key: imageKey}], offset: 0},
        focus: {path: [{_key: imageKey}], offset: 0},
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'start',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        ...dragSelection,
        backward: false,
      })
    })

    test('Scenario: drop after the drag origin end is allowed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKeyA = keyGenerator()
      const spanKeyA = keyGenerator()
      const blockKeyB = keyGenerator()
      const spanKeyB = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKeyA,
            _type: 'block',
            children: [{_key: spanKeyA, _type: 'span', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: blockKeyB,
            _type: 'block',
            children: [{_key: spanKeyB, _type: 'span', text: 'bar', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKeyA}, 'children', {_key: spanKeyA}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKeyA}, 'children', {_key: spanKeyA}],
          offset: 3,
        },
      }
      const dropSelection = {
        anchor: {
          path: [{_key: blockKeyB}, 'children', {_key: spanKeyB}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKeyB}, 'children', {_key: spanKeyB}],
          offset: 3,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'end',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).not.toEqual(initialValue)
      })
    })

    test('Scenario: collapsed drop mid-text of an entire-block drag origin is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: spanKey, _type: 'span', text: 'foobar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      // The full text of the block, so `isSelectingEntireBlocks` treats this
      // as an entire-blocks drag, same as dragging a block-object.
      const dragSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      }
      const dropSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: editor.getSnapshot(),
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'end',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        ...dragSelection,
        backward: false,
      })
    })

    test('Scenario: chrome drop inside the dragged container is suppressed', async () => {
      const keyGenerator = createTestKeyGenerator()
      const codeBlockKey = keyGenerator()
      const lineKey = keyGenerator()
      const lineSpanKey = keyGenerator()

      const codeBlockContainer = defineContainer({
        type: 'code-block',
        arrayField: 'lines',
      })

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {
              name: 'code-block',
              fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        initialValue: [
          {
            _key: codeBlockKey,
            _type: 'code-block',
            lines: [
              {
                _key: lineKey,
                _type: 'block',
                children: [
                  {_key: lineSpanKey, _type: 'span', text: 'foo', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        children: <NodePlugin nodes={[codeBlockContainer]} />,
      })

      await userEvent.click(locator)

      const dragSelection = {
        anchor: {path: [{_key: codeBlockKey}], offset: 0},
        focus: {path: [{_key: codeBlockKey}], offset: 0},
      }
      const dropSelection = {
        anchor: {
          path: [
            {_key: codeBlockKey},
            'lines',
            {_key: lineKey},
            'children',
            {_key: lineSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: codeBlockKey},
            'lines',
            {_key: lineKey},
            'children',
            {_key: lineSpanKey},
          ],
          offset: 1,
        },
      }

      const initialValue = editor.getSnapshot().context.value

      const json = converterPortableText.serialize({
        snapshot: {
          ...editor.getSnapshot(),
          context: {...editor.getSnapshot().context, selection: dragSelection},
        },
        event: {type: 'serialize', originEvent: 'drag.dragstart'},
      })
      if (json.type === 'serialization.failure') {
        assert.fail(json.reason)
      }

      const dataTransfer = new DataTransfer()
      dataTransfer.setData(json.mimeType, json.data)

      editor.send({
        type: 'drag.drop',
        originEvent: {dataTransfer},
        dragOrigin: {selection: dragSelection},
        position: {
          block: 'start',
          isEditor: false,
          isContainer: false,
          selection: dropSelection,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    test('Scenario: dragover inside the drag origin claims the native event', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()

      const {locator, editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: spanKey, _type: 'span', text: 'foobar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      const dragSelection = {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      }

      await userEvent.click(locator)
      editor.send({type: 'select', at: dragSelection})
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual({
          ...dragSelection,
          backward: false,
        })
      })

      const text = locator.element().querySelector('[data-pt-text]')
      assert(text)
      const rect = text.getBoundingClientRect()
      const clientX = rect.left + rect.width / 2
      const clientY = rect.top + rect.height / 2
      const dataTransfer = new DataTransfer()

      text.dispatchEvent(
        new DragEvent('dragstart', {
          bubbles: true,
          cancelable: true,
          dataTransfer,
          clientX,
          clientY,
        }),
      )

      await vi.waitFor(() => {
        expect(
          safeParse(dataTransfer.getData('application/x-portable-text')),
        ).toEqual(editor.getSnapshot().context.value)
      })

      const dragover = new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
        clientX,
        clientY,
      })
      text.dispatchEvent(dragover)

      expect(dragover.defaultPrevented).toBe(true)
    })
  })
})

describe('native whole-block release', () => {
  test('Scenario: whole-block dragover in the middle of a paragraph is not cancelled at root or inside a callout', async () => {
    const cancelled: Array<boolean> = []
    for (const insideCallout of [false, true]) {
      const keyGenerator = createTestKeyGenerator()
      const originKey = keyGenerator()
      const textKey = keyGenerator()
      const spanKey = keyGenerator()
      const calloutKey = keyGenerator()
      const blocks = [
        {_key: originKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: spanKey, _type: 'span', text: 'foo bar baz', marks: []},
          ],
        },
      ]
      const card = defineBlockObject({
        type: 'card',
        render: ({attributes, children}) => (
          <div {...attributes}>
            {children}
            <div contentEditable={false} draggable data-testid="origin">
              foo
            </div>
          </div>
        ),
      })
      const callout = defineContainer({type: 'callout', arrayField: 'content'})
      const {locator} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          blockObjects: [
            {name: 'card'},
            {
              name: 'callout',
              fields: [
                {
                  name: 'content',
                  type: 'array',
                  of: [{type: 'block'}, {type: 'card'}],
                },
              ],
            },
          ],
        }),
        initialValue: insideCallout
          ? [{_key: calloutKey, _type: 'callout', content: blocks}]
          : blocks,
        children: <NodePlugin nodes={[card, callout]} />,
      })
      await expect.element(locator).toBeVisible()
      const origin = locator.element().querySelector('[data-testid="origin"]')
      const text = locator.element().querySelector('[data-pt-text]')
      assert(origin)
      assert(text)
      const dataTransfer = new DataTransfer()
      origin.dispatchEvent(
        new DragEvent('dragstart', {
          bubbles: true,
          cancelable: true,
          dataTransfer,
        }),
      )
      expect(
        safeParse(dataTransfer.getData('application/x-portable-text')),
      ).toEqual([{_key: 'k0', _type: 'card'}])
      const rect = text.getBoundingClientRect()
      const event = new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      })
      text.dispatchEvent(event)
      cancelled.push(event.defaultPrevented)
      origin.dispatchEvent(
        new DragEvent('dragend', {bubbles: true, dataTransfer}),
      )
    }
    expect(cancelled).toEqual([false, false])
  })

  test('Scenario: releasing a whole block object over another block object moves it next to that block at root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()

    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'card'}],
      }),
      initialValue: [
        {_key: originKey, _type: 'card'},
        {_key: middleKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {_key: targetKey, _type: 'card'},
      ],
      children: <NodePlugin nodes={[card]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    assert(origin)
    assert(target)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k1', _type: 'card'},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
        },
        {_key: 'k4', _type: 'card'},
        {_key: 'k0', _type: 'card'},
      ])
    })
  })

  test('Scenario: releasing a whole text block over a block object moves it next to that block at root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()

    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'card'}],
      }),
      initialValue: [
        {_key: originKey, _type: 'card'},
        {_key: middleKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {_key: targetKey, _type: 'card'},
      ],
      children: <NodePlugin nodes={[card]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })

    await userEvent.click(text)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: textKey}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: textKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })
    await vi.waitFor(() => {
      expect(window.getSelection()?.toString()).toEqual('foo')
    })
    await userEvent.dragAndDrop(text, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([
      {
        _key: 'k2',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
      },
    ])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k0', _type: 'card'},
        {_key: 'k1', _type: 'card'},
        {_key: 'k4', _type: 'card'},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
        },
      ])
    })
  })

  test('Scenario: releasing a block object over itself leaves it in place at root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()

    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'card'}],
      }),
      initialValue: [
        {_key: originKey, _type: 'card'},
        {_key: middleKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {_key: targetKey, _type: 'card'},
      ],
      children: <NodePlugin nodes={[card]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, origin, {
      sourcePosition: {x: 20, y: 30},
      targetPosition: {x: 150, y: 30},
    })
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k0', _type: 'card'},
        {_key: 'k1', _type: 'card'},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
        },
        {_key: 'k4', _type: 'card'},
      ])
    })
  })

  test('Scenario: releasing a block object over the middle of text splits the text at root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()

    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'card'}],
      }),
      initialValue: [
        {_key: originKey, _type: 'card'},
        {_key: middleKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {_key: targetKey, _type: 'card'},
      ],
      children: <NodePlugin nodes={[card]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    const textRect = text.getBoundingClientRect()
    await userEvent.dragAndDrop(origin, text, {
      targetPosition: {x: (textRect.width * 2) / 3, y: textRect.height / 2},
    })
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k1', _type: 'card'},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'fo', marks: []}],
        },
        {_key: 'k0', _type: 'card'},
        {
          _key: 'k8',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k7', _type: 'span', text: 'o', marks: []}],
        },
        {_key: 'k4', _type: 'card'},
      ])
    })
  })

  test('Scenario: releasing a root block object over a nested block object with the same _key moves it next to that block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = originKey
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {_key: originKey, _type: 'card'},
        {_key: middleKey, _type: 'card'},
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {
          _key: calloutKey,
          _type: 'callout',
          content: [{_key: targetKey, _type: 'card'}],
        },
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelectorAll('[data-testid="k0"]')[0]
    const target = locator.element().querySelectorAll('[data-testid="k0"]')[1]
    assert(origin)
    assert(target)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    origin.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      origin.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k1', _type: 'card'},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
        },
        {
          _key: 'k4',
          _type: 'callout',
          content: [
            {_key: 'k0', _type: 'card'},
            {_key: 'k7', _type: 'card'},
          ],
        },
      ])
    })
  })

  test('Scenario: releasing a nested block object over a root block object with the same _key moves it next to that block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = originKey
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: originKey, _type: 'card'},
            {_key: middleKey, _type: 'card'},
          ],
        },
        {
          _key: textKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        },
        {_key: targetKey, _type: 'card'},
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelectorAll('[data-testid="k0"]')[0]
    const target = locator.element().querySelectorAll('[data-testid="k0"]')[1]
    assert(origin)
    assert(target)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    origin.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      origin.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: 'k4', _type: 'callout', content: [{_key: 'k1', _type: 'card'}]},
        {
          _key: 'k2',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
        },
        {_key: 'k0', _type: 'card'},
        {_key: 'k7', _type: 'card'},
      ])
    })
  })

  test('Scenario: releasing a whole block object over another block object moves it next to that block inside a callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: originKey, _type: 'card'},
            {_key: middleKey, _type: 'card'},
            {
              _key: textKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: spanKey, _type: 'span', text: 'foo', marks: []},
              ],
            },
            {_key: targetKey, _type: 'card'},
          ],
        },
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    assert(origin)
    assert(target)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k5',
          _type: 'callout',
          content: [
            {_key: 'k1', _type: 'card'},
            {
              _key: 'k2',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
            },
            {_key: 'k4', _type: 'card'},
            {_key: 'k0', _type: 'card'},
          ],
        },
      ])
    })
  })

  test('Scenario: releasing a whole text block over a block object moves it next to that block inside a callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: originKey, _type: 'card'},
            {_key: middleKey, _type: 'card'},
            {
              _key: textKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: spanKey, _type: 'span', text: 'foo', marks: []},
              ],
            },
            {_key: targetKey, _type: 'card'},
          ],
        },
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })

    await userEvent.click(text)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: textKey},
            'children',
            {_key: spanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: textKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    await vi.waitFor(() => {
      expect(window.getSelection()?.toString()).toEqual('foo')
    })
    await userEvent.dragAndDrop(text, target)
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([
      {
        _key: 'k2',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
      },
    ])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k5',
          _type: 'callout',
          content: [
            {_key: 'k0', _type: 'card'},
            {_key: 'k1', _type: 'card'},
            {_key: 'k4', _type: 'card'},
            {
              _key: 'k2',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: releasing a block object over itself leaves it in place inside a callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: originKey, _type: 'card'},
            {_key: middleKey, _type: 'card'},
            {
              _key: textKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: spanKey, _type: 'span', text: 'foo', marks: []},
              ],
            },
            {_key: targetKey, _type: 'card'},
          ],
        },
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    await userEvent.dragAndDrop(origin, origin, {
      sourcePosition: {x: 20, y: 30},
      targetPosition: {x: 150, y: 30},
    })
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k5',
          _type: 'callout',
          content: [
            {_key: 'k0', _type: 'card'},
            {_key: 'k1', _type: 'card'},
            {
              _key: 'k2',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k3', _type: 'span', text: 'foo', marks: []}],
            },
            {_key: 'k4', _type: 'card'},
          ],
        },
      ])
    })
  })

  test('Scenario: releasing a block object over the middle of text splits the text inside a callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const originKey = keyGenerator()
    const middleKey = keyGenerator()
    const textKey = keyGenerator()
    const spanKey = keyGenerator()
    const targetKey = keyGenerator()
    const calloutKey = keyGenerator()
    const card = defineBlockObject({
      type: 'card',
      render: ({attributes, children, node}) => (
        <div {...attributes}>
          {children}
          <div
            contentEditable={false}
            draggable
            data-testid={node._key}
            style={{height: 60, width: 300}}
          >
            foo
          </div>
        </div>
      ),
    })
    const callout = defineContainer({type: 'callout', arrayField: 'content'})
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'card'},
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block'}, {type: 'card'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: originKey, _type: 'card'},
            {_key: middleKey, _type: 'card'},
            {
              _key: textKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: spanKey, _type: 'span', text: 'foo', marks: []},
              ],
            },
            {_key: targetKey, _type: 'card'},
          ],
        },
      ],
      children: <NodePlugin nodes={[card, callout]} />,
    })
    const origin = locator.element().querySelector('[data-testid="k0"]')
    const target = locator.element().querySelector('[data-testid="k4"]')
    const text = locator.element().querySelector('[data-pt-text]')
    assert(origin)
    assert(target)
    assert(text)
    let ended = false
    let serialized: unknown
    const recordStart = (event: DragEvent) => {
      serialized = safeParse(
        event.dataTransfer?.getData('application/x-portable-text') ?? '',
      )
    }
    const recordEnd = () => {
      ended = true
    }
    window.addEventListener('dragstart', recordStart)
    window.addEventListener('dragend', recordEnd)
    onTestFinished(() => {
      window.removeEventListener('dragstart', recordStart)
      window.removeEventListener('dragend', recordEnd)
    })
    const textRect = text.getBoundingClientRect()
    await userEvent.dragAndDrop(origin, text, {
      targetPosition: {x: (textRect.width * 2) / 3, y: textRect.height / 2},
    })
    await vi.waitFor(() => {
      expect(ended).toEqual(true)
    })
    expect(serialized).toEqual([{_key: 'k0', _type: 'card'}])
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k5',
          _type: 'callout',
          content: [
            {_key: 'k1', _type: 'card'},
            {
              _key: 'k2',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k3', _type: 'span', text: 'fo', marks: []}],
            },
            {_key: 'k0', _type: 'card'},
            {
              _key: 'k9',
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [{_key: 'k8', _type: 'span', text: 'o', marks: []}],
            },
            {_key: 'k4', _type: 'card'},
          ],
        },
      ])
    })
  })
})
