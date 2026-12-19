import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {IS_MAC} from '../src/internal-utils/is-hotkey'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'code-block',
      fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
    },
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
    {name: 'image'},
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

const containers = [
  defineContainer({
    type: 'code-block',
    arrayField: 'lines',
    render: ({attributes, children}) => <pre {...attributes}>{children}</pre>,
  }),
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'table',
    arrayField: 'rows',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'row',
    arrayField: 'cells',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'cell',
    arrayField: 'content',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
]

describe('cross-container range delete', () => {
  test('Scenario: Backspace over a range across a callout and a sibling code-block keeps both containers', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const calloutBlockKey = keyGenerator()
    const calloutSpanKey = keyGenerator()
    const codeBlockKey = keyGenerator()
    const lineKey = keyGenerator()
    const lineSpanKey = keyGenerator()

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
              _key: calloutBlockKey,
              children: [
                {_type: 'span', _key: calloutSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _type: 'code-block',
          _key: codeBlockKey,
          lines: [
            {
              _type: 'block',
              _key: lineKey,
              children: [
                {_type: 'span', _key: lineSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={containers} />,
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: calloutBlockKey},
            'children',
            {_key: calloutSpanKey},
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
          offset: 2,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['CALLOUT:', '  B: f|', 'CODE-BLOCK:', '  B: r'].join('\n'),
    )
  })
})

const tableSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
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
                          of: [
                            {type: 'block'},
                            {
                              type: 'object',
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
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'row',
    arrayField: 'cells',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'cell',
    arrayField: 'content',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({attributes, children}) => <div {...attributes}>{children}</div>,
  }),
]

describe('cross-container range delete: deep structures', () => {
  test('Scenario: Backspace over a range from mid-line in a callout inside a table cell to root text below the table removes the selected content', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const calloutKey = keyGenerator()
    const lineKey = keyGenerator()
    const lineSpanKey = keyGenerator()
    const trailingLineKey = keyGenerator()
    const trailingLineSpanKey = keyGenerator()
    const trailingCellContentKey = keyGenerator()
    const trailingCellContentSpanKey = keyGenerator()
    const trailingCellKey = keyGenerator()
    const trailingCellInnerKey = keyGenerator()
    const trailingCellInnerSpanKey = keyGenerator()
    const textBlockKey = keyGenerator()
    const textSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaDefinition,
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
                    {
                      _type: 'callout',
                      _key: calloutKey,
                      content: [
                        {
                          _type: 'block',
                          _key: lineKey,
                          children: [
                            {
                              _type: 'span',
                              _key: lineSpanKey,
                              text: 'foo',
                              marks: [],
                            },
                          ],
                          markDefs: [],
                          style: 'normal',
                        },
                        {
                          _type: 'block',
                          _key: trailingLineKey,
                          children: [
                            {
                              _type: 'span',
                              _key: trailingLineSpanKey,
                              text: 'TRAIL_LINE',
                              marks: [],
                            },
                          ],
                          markDefs: [],
                          style: 'normal',
                        },
                      ],
                    },
                    {
                      _type: 'block',
                      _key: trailingCellContentKey,
                      children: [
                        {
                          _type: 'span',
                          _key: trailingCellContentSpanKey,
                          text: 'TRAIL_CELL_CONTENT',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: trailingCellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: trailingCellInnerKey,
                      children: [
                        {
                          _type: 'span',
                          _key: trailingCellInnerSpanKey,
                          text: 'TRAIL_CELL',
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
        {
          _type: 'block',
          _key: textBlockKey,
          children: [
            {_type: 'span', _key: textSpanKey, text: 'qux', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: tableKey},
            'rows',
            {_key: rowKey},
            'cells',
            {_key: cellKey},
            'content',
            {_key: calloutKey},
            'content',
            {_key: lineKey},
            'children',
            {_key: lineSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [{_key: textBlockKey}, 'children', {_key: textSpanKey}],
          offset: 2,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      [
        'TABLE:',
        '  ROW:',
        '    CELL:',
        '      CALLOUT:',
        '        B: f|',
        '    CELL:',
        '      B:',
        'B: x',
      ].join('\n'),
    )
  })

  test('Scenario: Backspace over a range from root text to mid-line in a callout inside a table cell removes the selected content', async () => {
    const keyGenerator = createTestKeyGenerator()
    const textBlockKey = keyGenerator()
    const textSpanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const leadingCellKey = keyGenerator()
    const leadingCellInnerKey = keyGenerator()
    const leadingCellInnerSpanKey = keyGenerator()
    const cellKey = keyGenerator()
    const leadingCellContentKey = keyGenerator()
    const leadingCellContentSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const leadingLineKey = keyGenerator()
    const leadingLineSpanKey = keyGenerator()
    const lineKey = keyGenerator()
    const lineSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: textBlockKey,
          children: [
            {_type: 'span', _key: textSpanKey, text: 'foo', marks: []},
          ],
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
                  _key: leadingCellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: leadingCellInnerKey,
                      children: [
                        {
                          _type: 'span',
                          _key: leadingCellInnerSpanKey,
                          text: 'LEAD_CELL',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: cellKey,
                  content: [
                    {
                      _type: 'block',
                      _key: leadingCellContentKey,
                      children: [
                        {
                          _type: 'span',
                          _key: leadingCellContentSpanKey,
                          text: 'LEAD_CELL_CONTENT',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                    {
                      _type: 'callout',
                      _key: calloutKey,
                      content: [
                        {
                          _type: 'block',
                          _key: leadingLineKey,
                          children: [
                            {
                              _type: 'span',
                              _key: leadingLineSpanKey,
                              text: 'LEAD_LINE',
                              marks: [],
                            },
                          ],
                          markDefs: [],
                          style: 'normal',
                        },
                        {
                          _type: 'block',
                          _key: lineKey,
                          children: [
                            {
                              _type: 'span',
                              _key: lineSpanKey,
                              text: 'baz',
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
        },
      ],
      children: <NodePlugin nodes={tableContainers} />,
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: textBlockKey}, 'children', {_key: textSpanKey}],
          offset: 1,
        },
        focus: {
          path: [
            {_key: tableKey},
            'rows',
            {_key: rowKey},
            'cells',
            {_key: cellKey},
            'content',
            {_key: calloutKey},
            'content',
            {_key: lineKey},
            'children',
            {_key: lineSpanKey},
          ],
          offset: 2,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      [
        'B: f|',
        'TABLE:',
        '  ROW:',
        '    CELL:',
        '      B:',
        '    CELL:',
        '      CALLOUT:',
        '        B: z',
      ].join('\n'),
    )
  })

  test('Scenario: Inserting a block after clearing all the text inside a callout lands the block inside the callout', async () => {
    // Slash-command flow: typing '/im' inside a callout, picking the
    // Image action raises 'delete' of the typed pattern then
    // 'insert.block' for the image. The image must land inside the
    // callout's 'content' field (replacing the empty placeholder
    // text block left by the delete), not as a root sibling after
    // the callout. Mirrors the playground's fact-box where a nested
    // text-block container is registered inside the callout's `of`
    // -- the configuration that triggers the bug, since the inner-
    // container registration is what causes the empty text block to
    // be unset (leaving the editor selection stale) instead of just
    // emptied.
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const containersWithCalloutBlock = [
      defineContainer({
        type: 'code-block',
        arrayField: 'lines',
        render: ({attributes, children}) => (
          <pre {...attributes}>{children}</pre>
        ),
      }),
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
        of: [
          defineTextBlock({
            type: 'block',
            render: ({attributes, children}) => (
              <p {...attributes}>{children}</p>
            ),
          }),
        ],
      }),
      defineContainer({
        type: 'table',
        arrayField: 'rows',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
      }),
      defineContainer({
        type: 'row',
        arrayField: 'cells',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
      }),
      defineContainer({
        type: 'cell',
        arrayField: 'content',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
      }),
    ]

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
                {_type: 'span', _key: spanKey, text: '/im', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={containersWithCalloutBlock} />,
    })

    const spanPath = [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]

    // Place the caret in the span (matches state after the user types '/im').
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 3},
        focus: {path: spanPath, offset: 3},
      },
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 3},
      },
    })

    editor.send({
      type: 'insert.block',
      block: {_type: 'image'},
      placement: 'auto',
      select: 'end',
    })

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['CALLOUT:', '  ^{IMAGE}|'].join('\n'),
    )
  })

  test('Scenario: Cmd-A + Delete via keyboard across a code-block, a callout and a table removes all of them', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const codeLineKey = keyGenerator()
    const codeSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const calloutBlockKey = keyGenerator()
    const calloutSpanKey = keyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cell1Key = keyGenerator()
    const cell1BlockKey = keyGenerator()
    const cell1SpanKey = keyGenerator()
    const cell2Key = keyGenerator()
    const cell2BlockKey = keyGenerator()
    const cell2SpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      schemaDefinition,
      keyGenerator,
      initialValue: [
        {
          _key: codeBlockKey,
          _type: 'code-block',
          lines: [
            {
              _key: codeLineKey,
              _type: 'block',
              children: [
                {_key: codeSpanKey, _type: 'span', text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: calloutBlockKey,
              _type: 'block',
              children: [
                {_key: calloutSpanKey, _type: 'span', text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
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
                  _key: cell1Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: cell1BlockKey,
                      _type: 'block',
                      children: [
                        {
                          _key: cell1SpanKey,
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
                {
                  _key: cell2Key,
                  _type: 'cell',
                  content: [
                    {
                      _key: cell2BlockKey,
                      _type: 'block',
                      children: [
                        {
                          _key: cell2SpanKey,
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
      children: <NodePlugin nodes={containers} />,
    })

    editor.send({type: 'focus'})
    await userEvent.keyboard(
      // Not `ControlOrMeta`: `userEvent` resolves that from the host OS while
      // the shortcut guard resolves the platform from the user agent, and
      // playwright's webkit reports a Mac user agent on Linux.
      IS_MAC ? '{Meta>}a{/Meta}' : '{Control>}a{/Control}',
    )
    await userEvent.keyboard('{Delete}')

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Delete over a range across nested containers registered only positionally clears the covered cell text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const row0Key = keyGenerator()
    const cell00Key = keyGenerator()
    const block00Key = keyGenerator()
    const span00Key = keyGenerator()
    const cell01Key = keyGenerator()
    const block01Key = keyGenerator()
    const span01Key = keyGenerator()
    const cell02Key = keyGenerator()
    const block02Key = keyGenerator()
    const span02Key = keyGenerator()
    const row1Key = keyGenerator()
    const cell10Key = keyGenerator()
    const block10Key = keyGenerator()
    const span10Key = keyGenerator()
    const cell11Key = keyGenerator()
    const block11Key = keyGenerator()
    const span11Key = keyGenerator()
    const cell12Key = keyGenerator()
    const block12Key = keyGenerator()
    const span12Key = keyGenerator()

    // Mirrors the playground's plugin.table.tsx: row and cell are
    // declared ONLY positionally inside table.of, NOT as top-level
    // entries in the containers array.
    const positionalTableContainers = [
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
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaDefinition,
      initialValue: [
        {
          _type: 'table',
          _key: tableKey,
          rows: [
            {
              _type: 'row',
              _key: row0Key,
              cells: [
                {
                  _type: 'cell',
                  _key: cell00Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block00Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: span00Key, text: '', marks: []},
                      ],
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: cell01Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block01Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: span01Key, text: '', marks: []},
                      ],
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: cell02Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block02Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: span02Key, text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
            {
              _type: 'row',
              _key: row1Key,
              cells: [
                {
                  _type: 'cell',
                  _key: cell10Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block10Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _type: 'span',
                          _key: span10Key,
                          text: 'foo',
                          marks: [],
                        },
                      ],
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: cell11Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block11Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _type: 'span',
                          _key: span11Key,
                          text: 'bar',
                          marks: [],
                        },
                      ],
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: cell12Key,
                  content: [
                    {
                      _type: 'block',
                      _key: block12Key,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {_type: 'span', _key: span12Key, text: '', marks: []},
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={positionalTableContainers} />,
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: tableKey},
            'rows',
            {_key: row0Key},
            'cells',
            {_key: cell00Key},
            'content',
            {_key: block00Key},
            'children',
            {_key: span00Key},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: tableKey},
            'rows',
            {_key: row1Key},
            'cells',
            {_key: cell11Key},
            'content',
            {_key: block11Key},
            'children',
            {_key: span11Key},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Delete}')

    // Assert text content of every cell in the resulting value.
    // Positional-only registration doesn't expose containers to toTextspec
    // (test utility limitation), so we read the value directly.
    const value = editor.getSnapshot().context.value as Array<
      Record<string, unknown>
    >
    const cellTexts = (
      value[0]!['rows'] as Array<Record<string, unknown>>
    ).flatMap((row) =>
      (row['cells'] as Array<Record<string, unknown>>).map(
        (cell) =>
          (
            (cell['content'] as Array<Record<string, unknown>>)[0]![
              'children'
            ] as Array<{text: string}>
          )[0]!.text,
      ),
    )
    expect(cellTexts).toEqual(['', '', '', '', '', ''])
  })

  test("Scenario: Delete over a range across three callouts in a panel clears the middle callout with a placeholder in the callout's own style", async () => {
    const keyGenerator = createTestKeyGenerator()
    const panelKey = keyGenerator()
    const c0 = keyGenerator()
    const b0 = keyGenerator()
    const s0 = keyGenerator()
    const c1 = keyGenerator()
    const b1 = keyGenerator()
    const s1 = keyGenerator()
    const c2 = keyGenerator()
    const b2 = keyGenerator()
    const s2 = keyGenerator()
    const spanPath = (callout: string, block: string, span: string) => [
      {_key: panelKey},
      'callouts',
      {_key: callout},
      'content',
      {_key: block},
      'children',
      {_key: span},
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}],
        blockObjects: [
          {
            name: 'panel',
            fields: [
              {
                name: 'callouts',
                type: 'array',
                of: [
                  {
                    type: 'object',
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
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'block',
                  _key: b0,
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'foo', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'block',
                  _key: b1,
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: s1, text: 'bar', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'block',
                  _key: b2,
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'baz', marks: []}],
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
              type: 'panel',
              arrayField: 'callouts',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath(c0, b0, s0), offset: 1},
        focus: {path: spanPath(c2, b2, s2), offset: 2},
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'block',
                  _key: b0,
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'f', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'block',
                  _key: 'k12',
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: 'k13', text: '', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'block',
                  _key: b2,
                  style: 'monospace',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'z', marks: []}],
                },
              ],
            },
          ],
        },
      ])
    })
  })
})

describe('cross-container range delete with a renamed root block', () => {
  test('Scenario: Delete over a range across three callouts in a panel clears the middle callout with a renamed placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const panelKey = keyGenerator()
    const c0 = keyGenerator()
    const b0 = keyGenerator()
    const s0 = keyGenerator()
    const c1 = keyGenerator()
    const b1 = keyGenerator()
    const s1 = keyGenerator()
    const c2 = keyGenerator()
    const b2 = keyGenerator()
    const s2 = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        block: {name: 'text'},
        styles: [{name: 'normal'}],
        blockObjects: [
          {
            name: 'panel',
            fields: [
              {
                name: 'callouts',
                type: 'array',
                of: [
                  {
                    type: 'object',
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
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'text',
                  _key: b0,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'foo', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'text',
                  _key: b1,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s1, text: 'bar', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'text',
                  _key: b2,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'baz', marks: []}],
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
              type: 'panel',
              arrayField: 'callouts',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: panelKey},
            'callouts',
            {_key: c0},
            'content',
            {_key: b0},
            'children',
            {_key: s0},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: panelKey},
            'callouts',
            {_key: c2},
            'content',
            {_key: b2},
            'children',
            {_key: s2},
          ],
          offset: 2,
        },
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'text',
                  _key: b0,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'f', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'text',
                  _key: 'k12',
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: 'k13', text: '', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'text',
                  _key: b2,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'z', marks: []}],
                },
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete over a range covering a whole callout inside a fact-box removes the callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const factBoxKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const tailKey = keyGenerator()
    const tailSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        block: {name: 'text'},
        blockObjects: [
          {
            name: 'fact-box',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {type: 'block'},
                  {
                    type: 'object',
                    name: 'callout',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'block'}]},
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
          _type: 'fact-box',
          _key: factBoxKey,
          content: [
            {
              _type: 'callout',
              _key: calloutKey,
              content: [
                {
                  _type: 'text',
                  _key: innerKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: innerSpanKey, text: 'foo', marks: []},
                  ],
                },
              ],
            },
            {
              _type: 'text',
              _key: tailKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: tailSpanKey, text: 'bar', marks: []},
              ],
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'fact-box',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: factBoxKey},
            'content',
            {_key: calloutKey},
            'content',
            {_key: innerKey},
            'children',
            {_key: innerSpanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: factBoxKey},
            'content',
            {_key: tailKey},
            'children',
            {_key: tailSpanKey},
          ],
          offset: 2,
        },
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'fact-box',
          _key: factBoxKey,
          content: [
            {
              _type: 'text',
              _key: tailKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: tailSpanKey, text: 'r', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })
})

describe('cross-container range delete in a field that renames its text block', () => {
  test('Scenario: Delete over a range across three renaming callouts in a panel clears the middle callout with a renamed placeholder', async () => {
    const keyGenerator = createTestKeyGenerator()
    const panelKey = keyGenerator()
    const c0 = keyGenerator()
    const b0 = keyGenerator()
    const s0 = keyGenerator()
    const c1 = keyGenerator()
    const b1 = keyGenerator()
    const s1 = keyGenerator()
    const c2 = keyGenerator()
    const b2 = keyGenerator()
    const s2 = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}],
        blockObjects: [
          {
            name: 'panel',
            fields: [
              {
                name: 'callouts',
                type: 'array',
                of: [
                  {
                    type: 'object',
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
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'paragraph',
                  _key: b0,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'foo', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'paragraph',
                  _key: b1,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s1, text: 'bar', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'paragraph',
                  _key: b2,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'baz', marks: []}],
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
              type: 'panel',
              arrayField: 'callouts',
              of: [
                defineContainer({
                  type: 'callout',
                  arrayField: 'content',
                  of: [defineTextBlock({type: 'paragraph'})],
                }),
              ],
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: panelKey},
            'callouts',
            {_key: c0},
            'content',
            {_key: b0},
            'children',
            {_key: s0},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: panelKey},
            'callouts',
            {_key: c2},
            'content',
            {_key: b2},
            'children',
            {_key: s2},
          ],
          offset: 2,
        },
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'panel',
          _key: panelKey,
          callouts: [
            {
              _type: 'callout',
              _key: c0,
              content: [
                {
                  _type: 'paragraph',
                  _key: b0,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s0, text: 'f', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c1,
              content: [
                {
                  _type: 'paragraph',
                  _key: 'k12',
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: 'k13', text: '', marks: []}],
                },
              ],
            },
            {
              _type: 'callout',
              _key: c2,
              content: [
                {
                  _type: 'paragraph',
                  _key: b2,
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: s2, text: 'z', marks: []}],
                },
              ],
            },
          ],
        },
      ])
    })
  })
})

describe('cross-container range delete in containers registered only positionally', () => {
  test('Scenario: Delete over a range covering exactly the content of a positionally registered callout clears the callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const panelKey = keyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const factKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'panel',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {type: 'block'},
                  {
                    type: 'object',
                    name: 'callout',
                    fields: [
                      {
                        name: 'content',
                        type: 'array',
                        of: [
                          {type: 'block'},
                          {
                            type: 'object',
                            name: 'fact',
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
        {
          _type: 'panel',
          _key: panelKey,
          content: [
            {
              _type: 'callout',
              _key: calloutKey,
              content: [
                {
                  _type: 'block',
                  _key: fooKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
                  ],
                },
                {
                  _type: 'fact',
                  _key: factKey,
                  content: [
                    {
                      _type: 'block',
                      _key: barKey,
                      style: 'normal',
                      markDefs: [],
                      children: [
                        {
                          _type: 'span',
                          _key: barSpanKey,
                          text: 'bar',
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
              type: 'panel',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
              of: [
                defineContainer({
                  type: 'callout',
                  arrayField: 'content',
                  render: ({attributes, children}) => (
                    <div {...attributes}>{children}</div>
                  ),
                  of: [
                    defineContainer({
                      type: 'fact',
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

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: panelKey},
            'content',
            {_key: calloutKey},
            'content',
            {_key: fooKey},
            'children',
            {_key: fooSpanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: panelKey},
            'content',
            {_key: calloutKey},
            'content',
            {_key: factKey},
            'content',
            {_key: barKey},
            'children',
            {_key: barSpanKey},
          ],
          offset: 3,
        },
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'panel',
          _key: panelKey,
          content: [
            {
              _type: 'callout',
              _key: calloutKey,
              content: [
                {
                  _type: 'block',
                  _key: fooKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: fooSpanKey, text: '', marks: []},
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
