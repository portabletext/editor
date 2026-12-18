import type {Patch} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import type {ReactElement} from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {NodePlugin} from '../src/plugins/plugin.node'
import {
  defineBlockObject,
  defineContainer,
  defineTextBlock,
} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

/**
 * Normalize browser-specific CSS serialization in innerHTML.
 * Webkit serializes outline:none as outline:medium and omits user-select:none.
 */
function normalizeInnerHTML(html: string): string {
  return html
    .replace(/outline: medium/g, 'outline: none')
    .replace(/ style="user-select: none;"/g, '')
}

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

describe('container rendering', () => {
  test('Scenario: A callout renders with the correct DOM structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    await createTestEditor({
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
              _key: 'content-block',
              children: [
                {
                  _type: 'span',
                  _key: 'content-span',
                  text: 'inside callout',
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

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      expect(editorElement!.innerHTML).toEqual(
        [
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;]"',
          ' data-pt-block="text">',
          '<div>',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].children[_key==&quot;k1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'hello',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k2&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k2&quot;].content[_key==&quot;content-block&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k2&quot;].content[_key==&quot;content-block&quot;].children[_key==&quot;content-span&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'inside callout',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: The node prop receives the raw node data', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const calloutKey = keyGenerator()

    const receivedNodes: Array<{_type: string; _key: string}> = []

    const trackingContainer = defineContainer({
      type: 'callout',
      arrayField: 'content',
      render: ({attributes, children, node}) => {
        receivedNodes.push({_type: node._type, _key: node._key})
        return (
          <div data-testid="callout" {...attributes}>
            {children}
          </div>
        )
      },
    })

    await createTestEditor({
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
              _key: 'content-block',
              children: [
                {
                  _type: 'span',
                  _key: 'content-span',
                  text: 'inside callout',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[trackingContainer]} />,
    })

    await vi.waitFor(() => {
      expect(receivedNodes.at(-1)).toEqual({
        _type: 'callout',
        _key: calloutKey,
      })
    })
  })

  test('Scenario: Loading a children container preserves its content without patches', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()

    const textPath1 = [{_key: fooKey}, 'children', {_key: fooSpanKey}]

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
      expect(editor.getSnapshot().context.value).toEqual([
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
                {_type: 'span', _key: innerSpanKey, text: 'inside', marks: []},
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
      expect(patches).toEqual([])
    })
    await vi.waitFor(() => {
      expect(locator.element().textContent).toEqual('fooinsidebar')
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {path: textPath1, offset: 3},
        focus: {path: textPath1, offset: 3},
      },
    })
    editor.send({type: 'insert.text', text: 'x'})
    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          type: 'diffMatchPatch',
          origin: 'local',
          path: [{_key: fooKey}, 'children', {_key: fooSpanKey}, 'text'],
          value: '@@ -1,3 +1,4 @@\n foo\n+x\n',
        },
      ])
    })
  })
})

describe('table with nested rows and cells', () => {
  const tableSchemaDefinition = defineSchema({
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
  })

  const tableContainer = defineContainer({
    type: 'table',
    arrayField: 'rows',
    render: ({attributes, children}) => (
      <table data-testid="table" {...attributes}>
        <tbody>{children}</tbody>
      </table>
    ),
  })

  const rowContainer = defineContainer({
    type: 'row',
    arrayField: 'cells',
    render: ({attributes, children}) => (
      <tr data-testid="row" {...attributes}>
        {children}
      </tr>
    ),
  })

  const cellContainer = defineContainer({
    type: 'cell',
    arrayField: 'content',
    render: ({attributes, children}) => (
      <td data-testid="cell" {...attributes}>
        {children}
      </td>
    ),
  })

  test('Scenario: A table renders three levels of nesting with the correct DOM structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: tableSchemaDefinition,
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
                      _key: 'block-0',
                      children: [
                        {
                          _type: 'span',
                          _key: 'span-0',
                          text: 'cell text',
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
      children: (
        <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
      ),
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      expect(editorElement!.innerHTML).toEqual(
        [
          '<table data-testid="table" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<tbody>',
          '<tr',
          ' data-testid="row"',
          ' data-pt-block="container"',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;]">',
          '<td',
          ' data-testid="cell"',
          ' data-pt-block="container"',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-0&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-0&quot;].children[_key==&quot;span-0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'cell text',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</td>',
          '</tr>',
          '</tbody>',
          '</table>',
        ].join(''),
      )
    })
  })
})

describe('container with non-editable fields', () => {
  const cardSchemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'card',
        fields: [
          {
            name: 'body',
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

  const cardContainer = defineContainer({
    type: 'card',
    arrayField: 'body',
    render: ({attributes, children}) => (
      <div data-testid="card" {...attributes}>
        {children}
      </div>
    ),
  })

  test('Scenario: Only editable fields render in the DOM', async () => {
    const keyGenerator = createTestKeyGenerator()
    const cardKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: cardSchemaDefinition,
      initialValue: [
        {
          _type: 'card',
          _key: cardKey,
          body: [
            {
              _type: 'block',
              _key: 'body-block',
              children: [
                {
                  _type: 'span',
                  _key: 'body-span',
                  text: 'card body',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
          tags: ['tag1', 'tag2'],
        },
      ],
      children: <NodePlugin nodes={[cardContainer]} />,
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      expect(editorElement!.innerHTML).toEqual(
        [
          '<div data-testid="card" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].body[_key==&quot;body-block&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].body[_key==&quot;body-block&quot;].children[_key==&quot;body-span&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'card body',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })
})

describe('positional block-leaf override', () => {
  test('Scenario: A block-leaf override in callout.of applies to text blocks inside the callout', async () => {
    // v2 equivalent of v6's "$..callout.block" scoped override. The
    // outer callout container's `of` array carries a leaf entry for
    // `type: 'block'` whose render replaces the engine default for
    // text blocks rendered as immediate children of that callout.
    //
    // Text blocks at the root keep using the engine default; only the
    // text block INSIDE the callout picks up the positional override.
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'root-block',
          children: [
            {
              _type: 'span',
              _key: 'root-span',
              text: 'root text',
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
              _key: 'callout-block',
              children: [
                {
                  _type: 'span',
                  _key: 'callout-span',
                  text: 'callout text',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div data-testid="callout" {...attributes}>
                  {children}
                </div>
              ),
              of: [
                defineTextBlock({
                  type: 'block',
                  render: ({attributes, children}) => (
                    <p data-testid="callout-block" {...attributes}>
                      {children}
                    </p>
                  ),
                }),
              ],
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      // The text block inside the callout picks up the positional override
      const calloutBlock = editorElement!.querySelector(
        '[data-testid="callout-block"]',
      )
      expect(calloutBlock).not.toEqual(null)
      expect(calloutBlock!.textContent).toEqual('callout text')

      // The text block at the root uses the engine default (no
      // data-testid="callout-block"). Its content should still be present.
      expect(editorElement!.textContent).toContain('root text')

      // And the root-level text block doesn't pass through the
      // callout-positional override (there's exactly one callout-block).
      const overrides = editorElement!.querySelectorAll(
        '[data-testid="callout-block"]',
      )
      expect(overrides.length).toEqual(1)
    })
  })

  test('Scenario: A block-object override in callout.of beats a global container of the same type', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const noteKey = keyGenerator()
    const noteBlockKey = keyGenerator()
    const noteSpanKey = keyGenerator()

    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'note'}]}],
          },
          {
            name: 'note',
            fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'note',
              _key: noteKey,
              body: [
                {
                  _type: 'block',
                  _key: noteBlockKey,
                  children: [
                    {_type: 'span', _key: noteSpanKey, text: 'foo', marks: []},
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
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div data-testid="callout" {...attributes}>
                  {children}
                </div>
              ),
              of: [
                defineBlockObject({
                  type: 'note',
                  render: ({attributes, children}) => (
                    <div data-testid="callout-note" {...attributes}>
                      {children}
                    </div>
                  ),
                }),
              ],
            }),
            defineContainer({
              type: 'note',
              arrayField: 'body',
              render: ({attributes, children}) => (
                <div data-testid="note" {...attributes}>
                  {children}
                </div>
              ),
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      const callout = locator.getByTestId('callout').element()
      expect(
        callout
          .querySelectorAll('[data-testid]')
          .values()
          .map((element) => element.getAttribute('data-testid'))
          .toArray(),
      ).toEqual(['callout-note'])
      expect(callout.querySelectorAll('[data-pt-block="text"]').length).toEqual(
        0,
      )
    })
  })

  test('Scenario: A catch-all block-object override in callout.of leaves a global container of the same type in place', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const noteKey = keyGenerator()
    const noteBlockKey = keyGenerator()
    const noteSpanKey = keyGenerator()

    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'note'}]}],
          },
          {
            name: 'note',
            fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'note',
              _key: noteKey,
              body: [
                {
                  _type: 'block',
                  _key: noteBlockKey,
                  children: [
                    {_type: 'span', _key: noteSpanKey, text: 'foo', marks: []},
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
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div data-testid="callout" {...attributes}>
                  {children}
                </div>
              ),
              of: [
                defineBlockObject({
                  type: '*',
                  render: ({attributes, children}) => (
                    <div data-testid="callout-note" {...attributes}>
                      {children}
                    </div>
                  ),
                }),
              ],
            }),
            defineContainer({
              type: 'note',
              arrayField: 'body',
              render: ({attributes, children}) => (
                <div data-testid="note" {...attributes}>
                  {children}
                </div>
              ),
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      const callout = locator.getByTestId('callout').element()
      expect(
        callout
          .querySelectorAll('[data-testid]')
          .values()
          .map((element) => element.getAttribute('data-testid'))
          .toArray(),
      ).toEqual(['note'])
      expect(callout.querySelectorAll('[data-pt-block="text"]').length).toEqual(
        1,
      )
    })
  })

  test('Scenario: A text-block override in callout.of beats a global container of the same type', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const noteKey = keyGenerator()
    const noteSpanKey = keyGenerator()

    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'note'}],
              },
            ],
          },
          {
            name: 'note',
            fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'note',
              _key: noteKey,
              children: [
                {_type: 'span', _key: noteSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div data-testid="callout" {...attributes}>
                  {children}
                </div>
              ),
              of: [
                defineTextBlock({
                  type: 'note',
                  render: ({attributes, children}) => (
                    <div data-testid="callout-note" {...attributes}>
                      {children}
                    </div>
                  ),
                }),
              ],
            }),
            defineContainer({
              type: 'note',
              arrayField: 'body',
              render: ({attributes, children}) => (
                <div data-testid="note" {...attributes}>
                  {children}
                </div>
              ),
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      const callout = locator.getByTestId('callout').element()
      expect(
        callout
          .querySelectorAll('[data-testid]')
          .values()
          .map((element) => element.getAttribute('data-testid'))
          .toArray(),
      ).toEqual(['callout-note'])
      expect(callout.querySelectorAll('[data-pt-block="text"]').length).toEqual(
        1,
      )
    })
  })
})

describe('container and renderer independence', () => {
  test('Scenario: A container without a renderer falls back to a default div', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'content-block',
              children: [
                {
                  _type: 'span',
                  _key: 'content-span',
                  text: 'inside callout',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            {
              ...calloutContainer,
              render: ({
                attributes,
                children,
              }: {
                attributes: Record<string, unknown>
                children: ReactElement
              }) => <div {...attributes}>{children}</div>,
            },
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      expect(editorElement!.innerHTML).toEqual(
        [
          '<div data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;content-block&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;content-block&quot;].children[_key==&quot;content-span&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'inside callout',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A renderer without a container renders as a void block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'content-block',
              children: [
                {
                  _type: 'span',
                  _key: 'content-span',
                  text: 'inside callout',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[]} />,
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)

      // The callout renders as a void block object, not using the custom renderer
      const calloutTestId = editorElement!.querySelector(
        '[data-testid="callout"]',
      )
      expect(calloutTestId).toEqual(null)

      // Verify it renders as a void block object with contentEditable=false
      const blockObject = editorElement!.querySelector(
        '[data-pt-block="object"]',
      )
      expect(blockObject).not.toEqual(null)
      expect(
        blockObject!.querySelector('[contenteditable="false"]'),
      ).not.toEqual(null)
    })
  })
})

describe('code block container', () => {
  const codeBlockSchemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'code-block',
        fields: [
          {
            name: 'code',
            type: 'array',
            of: [{type: 'block'}],
          },
        ],
      },
    ],
  })

  const codeBlockContainer = defineContainer({
    type: 'code-block',
    arrayField: 'code',
    render: ({attributes, children}) => (
      <pre data-testid="code-block" {...attributes}>
        <code>{children}</code>
      </pre>
    ),
  })

  test('Scenario: A code block renders with the correct DOM structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: codeBlockSchemaDefinition,
      initialValue: [
        {
          _type: 'code-block',
          _key: codeBlockKey,
          code: [
            {
              _type: 'block',
              _key: 'line-0',
              children: [
                {
                  _type: 'span',
                  _key: 'span-0',
                  text: 'const a = 1',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'line-1',
              children: [
                {
                  _type: 'span',
                  _key: 'span-1',
                  text: 'console.log(a)',
                  marks: [],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[codeBlockContainer]} />,
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)
      expect(editorElement!.innerHTML).toEqual(
        [
          '<pre data-testid="code-block" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<code>',
          '<div data-pt-path="[_key==&quot;k0&quot;].code[_key==&quot;line-0&quot;]" data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].code[_key==&quot;line-0&quot;].children[_key==&quot;span-0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'const a = 1',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div data-pt-path="[_key==&quot;k0&quot;].code[_key==&quot;line-1&quot;]" data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].code[_key==&quot;line-1&quot;].children[_key==&quot;span-1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'console.log(a)',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</code>',
          '</pre>',
        ].join(''),
      )
    })
  })
})

describe('gallery with void block objects', () => {
  const gallerySchemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'gallery',
        fields: [
          {
            name: 'items',
            type: 'array',
            of: [{type: 'image'}],
          },
        ],
      },
      {
        name: 'image',
        fields: [{name: 'url', type: 'string'}],
      },
    ],
  })

  const galleryContainer = defineContainer({
    type: 'gallery',
    arrayField: 'items',
    render: ({attributes, children}) => (
      <div data-testid="gallery" {...attributes}>
        {children}
      </div>
    ),
  })

  test('Scenario: A gallery renders void block objects with the correct DOM structure', async () => {
    const keyGenerator = createTestKeyGenerator()
    const galleryKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: gallerySchemaDefinition,
      initialValue: [
        {
          _type: 'gallery',
          _key: galleryKey,
          items: [
            {
              _type: 'image',
              _key: 'img-0',
              url: 'https://example.com/photo.jpg',
            },
            {
              _type: 'image',
              _key: 'img-1',
              url: 'https://example.com/photo2.jpg',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[galleryContainer]} />,
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)
      expect(normalizeInnerHTML(editorElement!.innerHTML)).toEqual(
        [
          '<div data-testid="gallery" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].items[_key==&quot;img-0&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img-0]',
          '</div>',
          '</div>',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].items[_key==&quot;img-1&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img-1]',
          '</div>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })
})

describe('cell with mixed content', () => {
  const mixedSchemaDefinition = defineSchema({
    blockObjects: [
      {
        name: 'image',
        fields: [{name: 'url', type: 'string'}],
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

  const tableContainer = defineContainer({
    type: 'table',
    arrayField: 'rows',
    render: ({attributes, children}) => (
      <table data-testid="table" {...attributes}>
        <tbody>{children}</tbody>
      </table>
    ),
  })

  const rowContainer = defineContainer({
    type: 'row',
    arrayField: 'cells',
    render: ({attributes, children}) => (
      <tr data-testid="row" {...attributes}>
        {children}
      </tr>
    ),
  })

  const cellContainer = defineContainer({
    type: 'cell',
    arrayField: 'content',
    render: ({attributes, children}) => (
      <td data-testid="cell" {...attributes}>
        {children}
      </td>
    ),
  })

  test('Scenario: A cell renders both text blocks and void block objects', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()

    await createTestEditor({
      keyGenerator,
      schemaDefinition: mixedSchemaDefinition,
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
                      _key: 'block-0',
                      children: [
                        {
                          _type: 'span',
                          _key: 'span-0',
                          text: 'text before image',
                          marks: [],
                        },
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                    {
                      _type: 'image',
                      _key: 'img-0',
                      url: 'https://example.com/photo.jpg',
                    },
                    {
                      _type: 'block',
                      _key: 'block-1',
                      children: [
                        {
                          _type: 'span',
                          _key: 'span-1',
                          text: 'text after image',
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
      children: (
        <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
      ),
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)
      expect(normalizeInnerHTML(editorElement!.innerHTML)).toEqual(
        [
          '<table data-testid="table" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<tbody>',
          '<tr',
          ' data-testid="row"',
          ' data-pt-block="container"',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;]">',
          '<td',
          ' data-testid="cell"',
          ' data-pt-block="container"',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-0&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-0&quot;].children[_key==&quot;span-0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'text before image',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;img-0&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img-0]',
          '</div>',
          '</div>',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-1&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].rows[_key==&quot;row-0&quot;].cells[_key==&quot;cell-0&quot;].content[_key==&quot;block-1&quot;].children[_key==&quot;span-1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'text after image',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</td>',
          '</tr>',
          '</tbody>',
          '</table>',
        ].join(''),
      )
    })
  })
})

describe('self-referential containers', () => {
  const listSchema = defineSchema({
    blockObjects: [
      {
        name: 'list',
        fields: [
          {
            name: 'items',
            type: 'array',
            of: [
              {
                type: 'object',
                name: 'list-item',
                fields: [
                  {
                    name: 'content',
                    type: 'array',
                    of: [{type: 'block'}, {type: 'list'}],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  })

  const listContainer = defineContainer({
    type: 'list',
    arrayField: 'items',
    render: ({attributes, children}) => (
      <ul data-testid="list" {...attributes}>
        {children}
      </ul>
    ),
  })

  const listItemContainer = defineContainer({
    type: 'list-item',
    arrayField: 'content',
    render: ({attributes, children}) => (
      <li data-testid="list-item" {...attributes}>
        {children}
      </li>
    ),
  })

  test('Scenario: A list nested 3 levels deep renders all levels as containers', async () => {
    const keyGenerator = createTestKeyGenerator()
    const k = () => keyGenerator()
    const block = (text: string) => ({
      _type: 'block' as const,
      _key: k(),
      children: [{_type: 'span', _key: k(), text, marks: []}],
      markDefs: [],
      style: 'normal',
    })
    const item = (content: any[]) => ({
      _type: 'list-item',
      _key: k(),
      content,
    })
    const list = (items: any[]) => ({_type: 'list', _key: k(), items})

    // Three levels: list > list-item > list > list-item > list > list-item
    const value = [
      list([
        item([
          block('outer'),
          list([item([block('middle'), list([item([block('inner')])])])]),
        ]),
      ]),
    ]

    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: listSchema,
      initialValue: value,
      children: <NodePlugin nodes={[listContainer, listItemContainer]} />,
    })

    await vi.waitFor(() => {
      expect(locator.getByTestId('list').elements()).toHaveLength(3)
    })
    await vi.waitFor(() => {
      expect(locator.getByTestId('list-item').elements()).toHaveLength(3)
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

const noTextBlockSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'image'}]}],
    },
    {name: 'image', fields: [{name: 'url', type: 'string'}]},
  ],
})

const noTextBlockCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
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

describe('renamed text block in a container', () => {
  test('Scenario: A text block renamed to the name of a registered container renders as a text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'note'}],
              },
            ],
          },
          {
            name: 'note',
            fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'note',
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
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div data-testid="callout" {...attributes}>
                  {children}
                </div>
              ),
            }),
            defineContainer({
              type: 'note',
              arrayField: 'body',
              render: ({attributes, children}) => (
                <div data-testid="note" {...attributes}>
                  {children}
                </div>
              ),
            }),
          ]}
        />
      ),
    })

    await vi.waitFor(() => {
      expect(
        normalizeInnerHTML(locator.getByTestId('callout').element().outerHTML),
      ).toEqual(
        [
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;].children[_key==&quot;k2&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'foo',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A text block renamed by the field renders as a text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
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
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(
        normalizeInnerHTML(locator.getByTestId('callout').element().outerHTML),
      ).toEqual(
        [
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;].children[_key==&quot;k2&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'foo',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A node with the root block name in the same container renders as a block object', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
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
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(
        normalizeInnerHTML(locator.getByTestId('callout').element().outerHTML),
      ).toEqual(
        [
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[block: k1]',
          '</div>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })

    expect(consoleError.mock.calls).toEqual([
      ['Unable to find Block Object "block" in Schema'],
    ])
  })

  test('Scenario: A node with the root block name in a container that declares no text block renders as a block object', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: noTextBlockSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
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
      children: <NodePlugin nodes={[noTextBlockCalloutContainer]} />,
    })

    await vi.waitFor(() => {
      expect(
        normalizeInnerHTML(locator.getByTestId('callout').element().outerHTML),
      ).toEqual(
        [
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[block: k1]',
          '</div>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })

    expect(consoleError.mock.calls).toEqual([
      ['Unable to find Block Object "block" in Schema'],
    ])
  })

  test('Scenario: An unrenamed text block in the same container renders as a text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: unrenamedSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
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
      expect(
        normalizeInnerHTML(locator.getByTestId('callout').element().outerHTML),
      ).toEqual(
        [
          '<div data-testid="callout" data-pt-block="container" data-pt-path="[_key==&quot;k0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;k0&quot;].content[_key==&quot;k1&quot;].children[_key==&quot;k2&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'foo',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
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
