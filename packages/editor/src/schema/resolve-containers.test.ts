import {compileSchema, defineSchema} from '@portabletext/schema'
import {describe, expect, test, vi} from 'vitest'
import {buildIndexMap} from '../../test-utils/build-index-map'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  defineBlockObject,
  defineContainer,
  defineTextBlock,
  type BlockObject,
  type Container,
  type ContainerConfig,
} from '../renderers/renderer.types'
import {buildPublicContainers} from './build-public-containers'
import {
  descendToParent,
  resolveContainerByPath,
  resolveContainers,
  resolveContainersRich,
  resolveNestedContainer,
  type ResolvedContainers,
} from './resolve-containers'

const containerRender: Container['render'] = ({children}) => children
const leafRender: BlockObject['render'] = ({children}) => children

/**
 * Test snapshots mirror the production shape closely enough for the
 * traversal helpers to descend. Tests use numeric paths via getAncestors;
 * the helpers compose isObjectNode + getAncestors over snapshot.context.
 */
function makeSnapshot(args: {
  schema: ReturnType<typeof compileSchema>
  containers:
    | ReadonlyMap<string, ContainerConfig>
    | ReadonlyMap<
        string,
        {type: string; field: import('./container-types').ChildArrayField}
      >
  value: ReadonlyArray<{_type: string; _key: string; [other: string]: unknown}>
}) {
  // Accept either rich (raw `ContainerConfig` map from `resolveContainersRich`
  // or hand-built fixtures) or already-narrowed `Containers`. Project rich
  // entries through `buildPublicContainers`; pass narrow entries straight
  // through.
  const first = args.containers.values().next().value
  const isAlreadyNarrow =
    first === undefined || !('container' in (first as object))
  const containers = isAlreadyNarrow
    ? (args.containers as import('@portabletext/traversal').Containers)
    : buildPublicContainers(args.containers as ResolvedContainers)
  return {
    context: {
      schema: args.schema,
      containers,
      value: Array.from(args.value),
    },
    indexMap: buildIndexMap(args.schema, args.containers, args.value),
  }
}

function makeRichInput(args: {
  schema: ReturnType<typeof compileSchema>
  containers: ResolvedContainers
  value: ReadonlyArray<{_type: string; _key: string; [other: string]: unknown}>
}) {
  return {
    containers: args.containers,
    snapshot: createTestSnapshot({
      context: {schema: args.schema, value: Array.from(args.value)},
    }),
  }
}

describe(resolveNestedContainer.name, () => {
  const calloutSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )

  test('pre-resolves a top-level container with no `of` overrides', () => {
    const config = resolveNestedContainer(
      calloutSchema,
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    )
    expect(config?.container.type).toEqual('callout')
    expect(config?.field.name).toEqual('content')
    expect(config?.of).toBeUndefined()
  })

  test('pre-resolves nested containers, attaching resolved fields at each level', () => {
    const tableSchema = compileSchema(
      defineSchema({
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
    )
    const config = resolveNestedContainer(
      tableSchema,
      defineContainer({
        type: 'table',
        arrayField: 'rows',
        render: containerRender,
        of: [
          defineContainer({
            type: 'row',
            arrayField: 'cells',
            render: containerRender,
            of: [
              defineContainer({
                type: 'cell',
                arrayField: 'content',
                render: containerRender,
              }),
            ],
          }),
        ],
      }),
    )
    expect(config?.container.type).toEqual('table')
    expect(config?.field.name).toEqual('rows')
    const rowEntry = config?.of?.[0]
    expect(rowEntry && 'container' in rowEntry).toEqual(true)
    if (!rowEntry || !('container' in rowEntry)) {
      throw new Error('expected row container')
    }
    expect(rowEntry.container.type).toEqual('row')
    expect(rowEntry.field.name).toEqual('cells')
    const cellEntry = rowEntry.of?.[0]
    expect(cellEntry && 'container' in cellEntry).toEqual(true)
    if (!cellEntry || !('container' in cellEntry)) {
      throw new Error('expected cell container')
    }
    expect(cellEntry.container.type).toEqual('cell')
    expect(cellEntry.field.name).toEqual('content')
  })

  test('warns with chain context when a nested registration is unresolvable', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const tableSchema = compileSchema(
        defineSchema({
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
      )
      const config = resolveNestedContainer(
        tableSchema,
        defineContainer({
          type: 'table',
          arrayField: 'rows',
          render: containerRender,
          of: [
            defineContainer({
              type: 'row',
              arrayField: 'cells',
              render: containerRender,
              of: [
                defineContainer({
                  type: 'cell',
                  // intentionally wrong field name
                  arrayField: 'contents' as 'content',
                  render: containerRender,
                }),
              ],
            }),
          ],
        }),
      )
      // The nested cell is skipped; table + row remain resolved.
      expect(config?.container.type).toEqual('table')
      const rowEntry = config?.of?.[0]
      expect(rowEntry && 'container' in rowEntry).toEqual(true)
      if (!rowEntry || !('container' in rowEntry)) {
        throw new Error('row missing')
      }
      expect(rowEntry.of).toEqual([])
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('(nested inside "table" inside "row")'),
      )
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('registration warnings', () => {
  const warningSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'table',
          fields: [
            {name: 'rows', type: 'array', of: [{type: 'block'}]},
            {name: 'title', type: 'string'},
            {name: 'tags', type: 'array', of: [{type: 'string'}]},
          ],
        },
      ],
    }),
  )

  test('unknown type names the type, not the field', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const config = resolveNestedContainer(
        warningSchema,
        defineContainer({
          type: 'tabel',
          arrayField: 'rows',
          render: containerRender,
        }),
      )
      expect(config).toBeUndefined()
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: type "tabel" not found in the schema. Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('missing field names the field on the (existing) type', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const config = resolveNestedContainer(
        warningSchema,
        defineContainer({
          type: 'table',
          arrayField: 'cols',
          render: containerRender,
        }),
      )
      expect(config).toBeUndefined()
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: field "cols" not found on type "table". Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('non-array field is reported as such', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const config = resolveNestedContainer(
        warningSchema,
        defineContainer({
          type: 'table',
          arrayField: 'title',
          render: containerRender,
        }),
      )
      expect(config).toBeUndefined()
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: field "title" on type "table" is not an array. Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('primitive-only array warns exactly once', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const config = resolveNestedContainer(
        warningSchema,
        defineContainer({
          type: 'table',
          arrayField: 'tags',
          render: containerRender,
        }),
      )
      expect(config).toBeUndefined()
      // Full-calls assertion: pins both the message and that the failure
      // does not double-warn (it used to emit a second, wrong "not
      // found" message).
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: field "tags" on type "table" contains only primitive types and cannot hold block content. Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('unknown positional leaf type warns and is skipped', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calloutSchema = compileSchema(
        defineSchema({
          blockObjects: [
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
          ],
        }),
      )
      const config = resolveNestedContainer(
        calloutSchema,
        defineContainer({
          type: 'callout',
          arrayField: 'content',
          render: containerRender,
          of: [
            defineBlockObject({type: 'image', render: leafRender}),
            defineBlockObject({type: 'missing', render: leafRender}),
            defineBlockObject({type: '*', render: leafRender}),
          ],
        }),
      )
      expect(
        config
          ? buildPublicContainers(new Map([['callout', config]]))
          : undefined,
      ).toEqual(
        new Map([
          [
            'callout',
            {
              kind: 'container',
              type: 'callout',
              field: {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'block',
                    styles: [
                      {name: 'normal', title: 'Normal', value: 'normal'},
                    ],
                    decorators: [],
                    annotations: [],
                    lists: [],
                    inlineObjects: [],
                  },
                  {type: 'image'},
                ],
              },
              of: [
                {kind: 'blockObject', type: 'image'},
                {kind: 'blockObject', type: '*'},
              ],
            },
          ],
        ]),
      )
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: type "missing" not found in the schema (nested inside "callout"). Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('unknown positional text block type warns and is skipped', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calloutSchema = compileSchema(
        defineSchema({
          blockObjects: [
            {
              name: 'callout',
              fields: [
                {
                  name: 'content',
                  type: 'array',
                  of: [{type: 'block'}, {type: 'block', name: 'codeLine'}],
                },
              ],
            },
          ],
        }),
      )
      expect(
        resolveNestedContainer(
          calloutSchema,
          defineContainer({
            type: 'callout',
            arrayField: 'content',
            of: [
              defineTextBlock({type: 'codeLine'}),
              defineTextBlock({type: 'missing'}),
            ],
          }),
        ),
      ).toEqual({
        container: {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [
            {kind: 'textBlock', type: 'codeLine'},
            {kind: 'textBlock', type: 'missing'},
          ],
        },
        field: {
          name: 'content',
          type: 'array',
          of: [
            {
              type: 'block',
              styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
              decorators: [],
              annotations: [],
              lists: [],
              inlineObjects: [],
            },
            {
              type: 'block',
              name: 'codeLine',
              styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
              decorators: [],
              annotations: [],
              lists: [],
              inlineObjects: [],
            },
          ],
        },
        of: [{textBlock: {kind: 'textBlock', type: 'codeLine'}}],
      })
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: type "missing" not found in the schema (nested inside "callout"). Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('text block named by the root block name in a renaming field warns and is skipped', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calloutSchema = compileSchema(
        defineSchema({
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
        }),
      )
      expect(
        resolveNestedContainer(
          calloutSchema,
          defineContainer({
            type: 'callout',
            arrayField: 'content',
            of: [defineTextBlock({type: 'block'})],
          }),
        ),
      ).toEqual({
        container: {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'textBlock', type: 'block'}],
        },
        field: {
          name: 'content',
          type: 'array',
          of: [
            {
              type: 'block',
              name: 'paragraph',
              styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
              decorators: [],
              annotations: [],
              lists: [],
              inlineObjects: [],
            },
          ],
        },
        of: [],
      })
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: type "block" not found in the schema (nested inside "callout"). Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test('literal block text block registration under a renamed root block in an unnamed block field warns and is skipped', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calloutSchema = compileSchema(
        defineSchema({
          block: {name: 'text'},
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
      )
      expect(
        resolveNestedContainer(
          calloutSchema,
          defineContainer({
            type: 'callout',
            arrayField: 'content',
            of: [defineTextBlock({type: 'block'})],
          }),
        ),
      ).toEqual({
        container: {
          kind: 'container',
          type: 'callout',
          arrayField: 'content',
          of: [{kind: 'textBlock', type: 'block'}],
        },
        field: {
          name: 'content',
          type: 'array',
          of: [
            {
              type: 'block',
              styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
              decorators: [],
              annotations: [],
              lists: [],
              inlineObjects: [],
            },
          ],
        },
        of: [],
      })
      expect(warnSpy.mock.calls).toEqual([
        [
          'registerNode: type "block" not found in the schema (nested inside "callout"). Registration skipped.',
        ],
      ])
    } finally {
      warnSpy.mockRestore()
    }
  })

  test("'throw' mode throws the same message", () => {
    expect(() =>
      resolveNestedContainer(
        warningSchema,
        defineContainer({
          type: 'tabel',
          arrayField: 'rows',
          render: containerRender,
        }),
        [],
        'throw',
      ),
    ).toThrow(
      'registerNode: type "tabel" not found in the schema. Registration skipped.',
    )
  })
})

describe(resolveContainerByPath.name, () => {
  const calloutSchema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )

  test('6. immediate-parent: finds and matches', () => {
    const containers = resolveContainersRich(calloutSchema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    ])
    const richInput = makeRichInput({
      schema: calloutSchema,
      containers,
      value: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
    })
    const result = resolveContainerByPath(
      richInput,
      [{_key: 'c0'}, 'content', {_key: 'b0'}],
      {_type: 'block', _key: 'b0'},
    )
    // 'block' has no registration outside parent's `of`. callout doesn't
    // declare a positional override for block, so falls back to top-level
    // - which has no 'block' entry. Returns undefined.
    expect(result).toBeUndefined()
  })

  test('7. parent has no `of` match: falls back to top-level', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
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
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
    )
    const containers = resolveContainersRich(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    ])
    const richInput = makeRichInput({
      schema,
      containers,
      value: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [{_type: 'image', _key: 'i0', src: 'foo.png'}],
        },
      ],
    })
    const result = resolveContainerByPath(
      richInput,
      [{_key: 'c0'}, 'content', {_key: 'i0'}],
      {_type: 'image', _key: 'i0'},
    )
    // callout's `of` is undefined (no positional overrides registered);
    // fallback to top-level lookup for 'image'. No top-level image
    // registration either, so undefined.
    expect(result).toBeUndefined()
  })

  test('8. nested-only chain: descent threads parent through ancestors', () => {
    const tableSchema = compileSchema(
      defineSchema({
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
    )
    const tableConfig = resolveNestedContainer(
      tableSchema,
      defineContainer({
        type: 'table',
        arrayField: 'rows',
        render: containerRender,
        of: [
          defineContainer({
            type: 'row',
            arrayField: 'cells',
            render: containerRender,
            of: [
              defineContainer({
                type: 'cell',
                arrayField: 'content',
                render: containerRender,
              }),
            ],
          }),
        ],
      }),
    )
    if (!tableConfig) {
      throw new Error('table failed')
    }
    const containers = new Map([['table', tableConfig]])
    const richInput = makeRichInput({
      schema: tableSchema,
      containers,
      value: [
        {
          _type: 'table',
          _key: 't0',
          rows: [
            {
              _type: 'row',
              _key: 'r0',
              cells: [{_type: 'cell', _key: 'cell0', content: []}],
            },
          ],
        },
      ],
    })
    const result = resolveContainerByPath(
      richInput,
      [{_key: 't0'}, 'rows', {_key: 'r0'}, 'cells', {_key: 'cell0'}],
      {_type: 'cell', _key: 'cell0'},
    )
    expect(result !== undefined).toEqual(true)
    if (!result || !('container' in result)) {
      throw new Error('expected cell container')
    }
    expect(result.container.type).toEqual('cell')
    expect(result.field.name).toEqual('content')
  })

  test('9. position-specific descent: same _type in two positions returns position-specific config', () => {
    const dualSchema = compileSchema(
      defineSchema({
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
                    name: 'cell',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
          {
            name: 'diagram',
            fields: [
              {
                name: 'shapes',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [
                      {name: 'markers', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )
    const tableConfig = resolveNestedContainer(
      dualSchema,
      defineContainer({
        type: 'table',
        arrayField: 'rows',
        render: containerRender,
        of: [
          defineContainer({
            type: 'cell',
            arrayField: 'content',
            render: containerRender,
          }),
        ],
      }),
    )
    const diagramConfig = resolveNestedContainer(
      dualSchema,
      defineContainer({
        type: 'diagram',
        arrayField: 'shapes',
        render: containerRender,
        of: [
          defineContainer({
            type: 'cell',
            arrayField: 'markers',
            render: containerRender,
          }),
        ],
      }),
    )
    if (!tableConfig || !diagramConfig) {
      throw new Error('failed')
    }
    const containers = new Map([
      ['table', tableConfig],
      ['diagram', diagramConfig],
    ])
    const richInput = makeRichInput({
      schema: dualSchema,
      containers,
      value: [
        {
          _type: 'table',
          _key: 't0',
          rows: [{_type: 'cell', _key: 'tcell', content: []}],
        },
        {
          _type: 'diagram',
          _key: 'd0',
          shapes: [{_type: 'cell', _key: 'dcell', markers: []}],
        },
      ],
    })
    const tableCell = resolveContainerByPath(
      richInput,
      [{_key: 't0'}, 'rows', {_key: 'tcell'}],
      {_type: 'cell', _key: 'tcell'},
    )
    const diagramCell = resolveContainerByPath(
      richInput,
      [{_key: 'd0'}, 'shapes', {_key: 'dcell'}],
      {_type: 'cell', _key: 'dcell'},
    )
    if (!tableCell || !('container' in tableCell)) {
      throw new Error('table cell')
    }
    if (!diagramCell || !('container' in diagramCell)) {
      throw new Error('diagram cell')
    }
    expect(tableCell.field.name).toEqual('content')
    expect(diagramCell.field.name).toEqual('markers')
  })

  test('10. leaf-ancestor short-circuit: descendants of a leaf-resolved ancestor return undefined', () => {
    const schema = compileSchema(
      defineSchema({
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
                    name: 'image',
                    fields: [
                      {name: 'caption', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    )
    const calloutConfig = resolveNestedContainer(
      schema,
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
        of: [defineBlockObject({type: 'image', render: leafRender})],
      }),
    )
    if (!calloutConfig) {
      throw new Error('callout failed')
    }
    const containers = new Map([['callout', calloutConfig]])
    const richInput = makeRichInput({
      schema,
      containers,
      value: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'image',
              _key: 'i0',
              caption: [{_type: 'block', _key: 'b0', children: []}],
            },
          ],
        },
      ],
    })
    // Path points to a block inside an image's caption inside the callout.
    // The image is resolved as a leaf in callout's `of`; descent stops
    // returning undefined for descendants.
    const result = resolveContainerByPath(
      richInput,
      [{_key: 'c0'}, 'content', {_key: 'i0'}, 'caption', {_key: 'b0'}],
      {_type: 'block', _key: 'b0'},
    )
    expect(result).toBeUndefined()
  })

  test('11. path-driven top-level fallthrough: no container ancestor returns containers.get(_type)', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const containers = resolveContainersRich(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    ])
    const richInput = makeRichInput({
      schema,
      containers,
      value: [{_type: 'callout', _key: 'c0', content: []}],
    })
    // Top-level callout has no container ancestor; `descendToParent`
    // returns undefined, then `resolveContainerByPath` falls back to
    // the global `containers.get` entry.
    const result = resolveContainerByPath(richInput, [{_key: 'c0'}], {
      _type: 'callout',
      _key: 'c0',
    })
    expect(result !== undefined).toEqual(true)
    if (!result || !('container' in result)) {
      throw new Error('expected callout')
    }
    expect(result.container.type).toEqual('callout')
  })
})

describe(descendToParent.name, () => {
  test('returns undefined when path has no container ancestor', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    ])
    const snapshot = makeSnapshot({
      schema,
      containers,
      value: [{_type: 'callout', _key: 'c0', content: []}],
    })
    // Top-level node has no parent.
    expect(descendToParent(snapshot, [{_key: 'c0'}])).toBeUndefined()
  })

  test('returns parent ContainerConfig and parentPath for nested node', () => {
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: containerRender,
      }),
    ])
    const snapshot = makeSnapshot({
      schema,
      containers,
      value: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
    })
    const descent = descendToParent(snapshot, [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
    ])
    expect(descent?.parent.type).toEqual('callout')
    expect(descent?.parentPath).toEqual([{_key: 'c0'}])
  })
})
