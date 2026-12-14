import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {IS_MAC} from '../src/internal-utils/is-hotkey'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

/**
 * Pressing Backspace or Delete inside an empty callout should remove the
 * callout entirely. The structural-container heuristic kicks in only when the
 * callout has *content* — empty containers don't earn preservation.
 */

/**
 * Cascade rule: a Backspace or Delete that starts inside a lonely empty
 * editable container walks up the ancestor chain looking for the first
 * ancestor whose parent field accepts the payload (the original empty
 * text block). When found, every container from origin up through that
 * ancestor is unset and the payload lands at the ancestor's sibling
 * position. If a non-lonely ancestor is hit before an accepting parent
 * is found, the whole cascade no-ops.
 *
 * In practice we only ever cascade with an empty text block as payload,
 * so the gate is "does this level's parent's of include {type: 'block'}".
 */

const tableSchemaPermissive = defineSchema({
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

const tableContainersPermissive = [
  defineContainer({
    type: 'table',
    arrayField: 'rows',
  }),
  defineContainer({
    type: 'row',
    arrayField: 'cells',
  }),
  defineContainer({
    type: 'cell',
    arrayField: 'content',
  }),
  defineContainer({
    type: 'callout',
    arrayField: 'content',
  }),
]

const tableSchemaStructural = defineSchema({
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
                            {type: 'image'},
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

const tableContainersStructural = [
  defineContainer({
    type: 'table',
    arrayField: 'rows',
  }),
  defineContainer({
    type: 'row',
    arrayField: 'cells',
  }),
  defineContainer({
    type: 'cell',
    arrayField: 'content',
  }),
  defineContainer({
    type: 'callout',
    arrayField: 'content',
  }),
]

const calloutInPermissiveCellSelection = {
  path: [
    {_key: 't0'},
    'rows',
    {_key: 'r0'},
    'cells',
    {_key: 'c0'},
    'content',
    {_key: 'co0'},
    'content',
    {_key: 'cb0'},
    'children',
    {_key: 'cs0'},
  ],
  offset: 0,
}

describe('delete on empty container - nested cascade', () => {
  test('Scenario: Pressing Backspace in an empty callout in a permissive cell unwraps only the callout', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaPermissive,
      initialValue: [
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'c0',
                  content: [
                    {
                      _type: 'callout',
                      _key: 'co0',
                      content: [
                        {
                          _type: 'block',
                          _key: 'cb0',
                          children: [
                            {_type: 'span', _key: 'cs0', text: '', marks: []},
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
      children: <NodePlugin nodes={tableContainersPermissive} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: calloutInPermissiveCellSelection,
        focus: calloutInPermissiveCellSelection,
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      // Cell accepts text blocks, so the cascade stops at the cell:
      // only the callout is unset. The callout's empty text block
      // takes its place inside the cell. Table and row stay intact.
      const value = editor.getSnapshot().context.value
      expect(value).toEqual([
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'c0',
                  content: [
                    {
                      _type: 'block',
                      _key: 'cb0',
                      children: [
                        {_type: 'span', _key: 'cs0', text: '', marks: []},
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

  test('Scenario: Pressing Backspace in an empty callout in a lonely structural cell cascades all the way to root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaStructural,
      initialValue: [
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'c0',
                  content: [
                    {
                      _type: 'callout',
                      _key: 'co0',
                      content: [
                        {
                          _type: 'block',
                          _key: 'cb0',
                          children: [
                            {_type: 'span', _key: 'cs0', text: '', marks: []},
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
      children: <NodePlugin nodes={tableContainersStructural} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: calloutInPermissiveCellSelection,
        focus: calloutInPermissiveCellSelection,
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      // Cell rejects text blocks, row only accepts cell, table only
      // accepts row. Cascade promotes all the way to root, which does
      // accept text blocks. Table+row+cell+callout all unset, empty
      // text block becomes the lone block at root.
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
    })
  })

  test('Scenario: Pressing Backspace in an empty callout in a lonely structural cell with a text block before lands the payload after that text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaStructural,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        },
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'c0',
                  content: [
                    {
                      _type: 'callout',
                      _key: 'co0',
                      content: [
                        {
                          _type: 'block',
                          _key: 'cb0',
                          children: [
                            {_type: 'span', _key: 'cs0', text: '', marks: []},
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
      children: <NodePlugin nodes={tableContainersStructural} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: calloutInPermissiveCellSelection,
        focus: calloutInPermissiveCellSelection,
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      // Backspace direction = before; payload lands before the table's
      // sibling position (i.e. as the new second block, after foo).
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\nB: |')
    })
  })

  test('Scenario: Pressing Backspace in an empty callout in a structural cell with sibling cells changes nothing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaStructural,
      initialValue: [
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [
                {
                  _type: 'cell',
                  _key: 'c0',
                  content: [
                    {
                      _type: 'callout',
                      _key: 'co0',
                      content: [
                        {
                          _type: 'block',
                          _key: 'cb0',
                          children: [
                            {_type: 'span', _key: 'cs0', text: '', marks: []},
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  _type: 'cell',
                  _key: 'c1',
                  content: [
                    {
                      _type: 'callout',
                      _key: 'co1',
                      content: [
                        {
                          _type: 'block',
                          _key: 'cb1',
                          children: [
                            {
                              _type: 'span',
                              _key: 'cs1',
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
        },
      ],
      children: <NodePlugin nodes={tableContainersStructural} />,
    })

    const before = editor.getSnapshot().context.value

    editor.send({
      type: 'select',
      at: {
        anchor: calloutInPermissiveCellSelection,
        focus: calloutInPermissiveCellSelection,
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      // Cell rejects text blocks. Cascade tries to promote past cell,
      // but the cell has a sibling (c1), so promotion would damage
      // sibling content. Whole cascade no-ops; the table is unchanged.
      expect(editor.getSnapshot().context.value).toEqual(before)
    })
  })
})

/**
 * Editable containers can be registered both on object nodes (the
 * structural shell, e.g. `fact-box`) and on the text blocks inside
 * them (a nested `defineContainer({type:'block'})` inside fact-box's
 * `of` for custom block rendering). The unwrap-on-empty-Backspace
 * rule should only fire for the structural object-level registration.
 * Text-block-level container registrations are a render-customization
 * concern and shouldn't trigger container deletion when the user hits
 * Backspace inside an empty paragraph.
 */
describe('delete on empty container - nested block container', () => {
  const schemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'fact-box',
        fields: [
          {
            name: 'content',
            type: 'array',
            of: [
              {
                type: 'block',
                styles: [{name: 'normal'}, {name: 'h1'}],
                decorators: [{name: 'strong'}],
                annotations: [],
                lists: [],
                inlineObjects: [],
              },
            ],
          },
        ],
      },
    ],
  })

  const containers = [
    defineContainer({
      type: 'fact-box',
      arrayField: 'content',
      of: [
        defineTextBlock({
          type: 'block',
          render: ({attributes, children}) => (
            <p data-testid="fact-box-text-block" {...attributes}>
              {children}
            </p>
          ),
        }),
      ],
    }),
  ]

  test('Scenario: Pressing Backspace inside an empty fact-box with a nested block container unwraps the fact-box', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'fact-box',
          _key: 'f0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 's0', text: '', marks: []}],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={containers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'f0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'f0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 0,
        },
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
    })
  })

  test('Scenario: Pressing Backspace at the start of a non-first text block inside a fact-box merges it with the previous block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'fact-box',
          _key: 'f0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            },
            {
              _type: 'block',
              _key: 'b1',
              style: 'normal',
              markDefs: [],
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
            },
          ],
        },
      ],
      children: <NodePlugin nodes={containers} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'f0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'f0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
        },
      },
    })

    editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['FACT-BOX:', '  B: foo|bar'].join('\n'),
      )
    })
  })
})

const renamedSchemaDefinition = defineSchema({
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
describe('merging text blocks renamed by the container field', () => {
  test('Scenario: Select-all delete inside a container empties the renamed text block', async () => {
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
        anchor: {path: firstSpanPath, offset: 1},
        focus: {path: firstSpanPath, offset: 1},
      },
    })
    await userEvent.keyboard(
      IS_MAC ? '{Meta>}a{/Meta}' : '{Control>}a{/Control}',
    )
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Select-all delete inside a container empties the unrenamed text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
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
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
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
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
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
        anchor: {path: firstSpanPath, offset: 1},
        focus: {path: firstSpanPath, offset: 1},
      },
    })
    await userEvent.keyboard(
      IS_MAC ? '{Meta>}a{/Meta}' : '{Control>}a{/Control}',
    )
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: firstBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })
})

const renamedPairSchemaDefinition = defineSchema({
  lists: [{name: 'bullet'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [
            {type: 'block', name: 'paragraph'},
            {type: 'block', name: 'heading'},
          ],
        },
      ],
    },
  ],
})

const renamedPairCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  of: [
    defineTextBlock({type: 'paragraph'}),
    defineTextBlock({type: 'heading'}),
  ],
  render: ({attributes, children}) => (
    <div data-testid="callout" {...attributes}>
      {children}
    </div>
  ),
})

describe('merging text blocks renamed by a field with two block members', () => {
  test('Scenario: Select-all delete inside a container empties the text block named by the second block member', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'heading',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'heading',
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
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
        anchor: {path: firstSpanPath, offset: 1},
        focus: {path: firstSpanPath, offset: 1},
      },
    })
    await userEvent.keyboard(
      IS_MAC ? '{Meta>}a{/Meta}' : '{Control>}a{/Control}',
    )
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'heading',
              _key: firstBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Deleting a range that empties a text block named by the second block member removes that block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'heading',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'heading',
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
    })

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
          offset: 0,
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
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'heading',
              _key: secondBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'ar', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Deleting a range that empties a text block named by the first block member removes that block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
    })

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
          offset: 0,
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
    editor.send({type: 'delete'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'ar', marks: []},
              ],
            },
          ],
        },
      ])
    })
  })
})

describe('merging text blocks renamed by the container field with the keyboard', () => {
  test('Scenario: Backspace at the start of the second renamed text block merges it into the first', async () => {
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
    const secondSpanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: secondSpanPath, offset: 0},
        focus: {path: secondSpanPath, offset: 0},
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
              children: [
                {_type: 'span', _key: 'k2', text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Backspace at the start of the second unrenamed text block merges it into the first', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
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
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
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
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const secondSpanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: secondSpanPath, offset: 0},
        focus: {path: secondSpanPath, offset: 0},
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
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete at the end of the first renamed text block merges the second into it', async () => {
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete at the end of the first unrenamed text block merges the second into it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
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
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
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
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foobar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete at the start of an empty renamed text block removes it and lands in the next one', async () => {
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
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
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
        anchor: {path: firstSpanPath, offset: 0},
        focus: {path: firstSpanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        selection: editor.getSnapshot().context.selection,
      }).toEqual({
        value: [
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
              },
            ],
          },
        ],
        selection: {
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
        },
      })
    })
  })
})

describe('merging text blocks named by different block members with the keyboard', () => {
  test('Scenario: Delete at the end of a text block before one named by another block member leaves both blocks alone', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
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
              _type: 'heading',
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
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
    await userEvent.keyboard('{Delete}')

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
              _type: 'heading',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Backspace at the start of a text block after one named by another block member leaves both blocks alone', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'heading',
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)
    const secondSpanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: secondSpanPath, offset: 0},
        focus: {path: secondSpanPath, offset: 0},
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
              _type: 'heading',
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete in an empty list item before a text block named by another block member keeps that block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedPairSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'heading',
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
      children: <NodePlugin nodes={[renamedPairCalloutContainer]} />,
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
        anchor: {path: firstSpanPath, offset: 0},
        focus: {path: firstSpanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'heading',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'k0'}, 'content', {_key: 'k3'}, 'children', {_key: 'k4'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k0'}, 'content', {_key: 'k3'}, 'children', {_key: 'k4'}],
        offset: 0,
      },
      backward: false,
    })
  })
})

const annotatedRenamedSchemaDefinition = defineSchema({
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

const annotatedUnrenamedSchemaDefinition = defineSchema({
  annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

describe('merging annotated text blocks renamed by the container field', () => {
  test('Scenario: Delete merging an annotated renamed text block into the one before it keeps the annotation', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: annotatedRenamedSchemaDefinition,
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
                {
                  _type: 'span',
                  _key: secondSpanKey,
                  text: 'bar',
                  marks: [linkKey],
                },
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foo', marks: []},
                {_type: 'span', _key: 'k4', text: 'bar', marks: ['k5']},
              ],
              markDefs: [
                {_type: 'link', _key: 'k5', href: 'https://example.com'},
              ],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete merging an annotated unrenamed text block into the one before it keeps the annotation', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: annotatedUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: secondBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: secondSpanKey,
                  text: 'bar',
                  marks: [linkKey],
                },
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foo', marks: []},
                {_type: 'span', _key: 'k4', text: 'bar', marks: ['k5']},
              ],
              markDefs: [
                {_type: 'link', _key: 'k5', href: 'https://example.com'},
              ],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

describe('merging text blocks whose markDef keys collide', () => {
  test('Scenario: Delete merging renamed text blocks that share a markDef key renames the incoming definition', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: annotatedRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: firstSpanKey,
                  text: 'foo',
                  marks: ['shared'],
                },
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://first.example'},
              ],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: secondBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: secondSpanKey,
                  text: 'bar',
                  marks: ['shared'],
                },
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://second.example'},
              ],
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foo', marks: ['shared']},
                {_type: 'span', _key: 'k4', text: 'bar', marks: ['k7']},
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://first.example'},
                {_type: 'link', _key: 'k7', href: 'https://second.example'},
              ],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete merging unrenamed text blocks that share a markDef key renames the incoming definition', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: annotatedUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: firstBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: firstSpanKey,
                  text: 'foo',
                  marks: ['shared'],
                },
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://first.example'},
              ],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: secondBlockKey,
              children: [
                {
                  _type: 'span',
                  _key: secondSpanKey,
                  text: 'bar',
                  marks: ['shared'],
                },
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://second.example'},
              ],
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
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k1',
              children: [
                {_type: 'span', _key: 'k2', text: 'foo', marks: ['shared']},
                {_type: 'span', _key: 'k4', text: 'bar', marks: ['k7']},
              ],
              markDefs: [
                {_type: 'link', _key: 'shared', href: 'https://first.example'},
                {_type: 'link', _key: 'k7', href: 'https://second.example'},
              ],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

const listRenamedSchemaDefinition = defineSchema({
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

const listUnrenamedSchemaDefinition = defineSchema({
  lists: [{name: 'bullet'}],
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

describe('deleting in a list item renamed by the container field', () => {
  test('Scenario: Delete in an empty renamed list item merges the next text block into it and keeps the list', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listRenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'paragraph',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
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
        anchor: {path: firstSpanPath, offset: 0},
        focus: {path: firstSpanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'paragraph',
              _key: 'k7',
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

  test('Scenario: Delete in an empty unrenamed list item merges the next text block into it and keeps the list', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: '', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'bullet',
              level: 1,
            },
            {
              _type: 'block',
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
      children: <NodePlugin nodes={[unrenamedCalloutContainer]} />,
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
        anchor: {path: firstSpanPath, offset: 0},
        focus: {path: firstSpanPath, offset: 0},
      },
    })
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'block',
              _key: 'k7',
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

  test('Scenario: Backspace at the start of a renamed list item clears its list properties', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listRenamedSchemaDefinition,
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
    const secondSpanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: secondSpanPath, offset: 0},
        focus: {path: secondSpanPath, offset: 0},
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
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Backspace at the start of an unrenamed list item clears its list properties', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listUnrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: containerKey,
          content: [
            {
              _type: 'block',
              _key: firstBlockKey,
              children: [
                {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: secondBlockKey,
              children: [
                {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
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
    const secondSpanPath = [
      {_key: containerKey},
      'content',
      {_key: secondBlockKey},
      'children',
      {_key: secondSpanKey},
    ]
    editor.send({
      type: 'select',
      at: {
        anchor: {path: secondSpanPath, offset: 0},
        focus: {path: secondSpanPath, offset: 0},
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
              _key: 'k1',
              children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'k3',
              children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})
