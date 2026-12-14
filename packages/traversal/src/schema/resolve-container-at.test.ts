// Keep in sync with `packages/editor/src/schema/resolve-container-at.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getContainer} from '../traversal/get-container'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from '../traversal/node-traversal-testbed'
import {getEnclosingContainer} from './get-enclosing-container'
import {isEditableContainer} from './is-editable-container'
import {resolveContainerAt} from './resolve-container-at'

describe(`${resolveContainerAt.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('inside a callout, a compact container path (the innermost container with an index after it) resolves nothing', () => {
    const value = [
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    expect(
      resolveContainerAt(
        createTestSnapshot({
          context: {schema, containers, value: value as never},
        }),
        [{_key: 'c0'}, 0],
      ),
    ).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact container path (keyed) resolves nothing', () => {
    const value = [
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
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ]

    expect(
      resolveContainerAt(
        createTestSnapshot({
          context: {schema, containers, value: value as never},
        }),
        [{_key: 'c0'}, {_key: 'c1'}],
      ),
    ).toEqual(undefined)
  })

  test('inside a field with its own sub-schema, a compact container path (the innermost container with an index after it) resolves nothing', () => {
    const value = [
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    expect(
      resolveContainerAt(
        createTestSnapshot({
          context: {schema, containers, value: value as never},
        }),
        [{_key: 'n0'}, 0],
      ),
    ).toEqual(undefined)
  })
})

describe(`${getContainer.name} with a node addressed by index`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('a container without a key is found at its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const block = {
      _type: 'block',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout] as never},
    })

    expect(getContainer(snapshot, [0])).toEqual({node: callout, path: [0]})
  })

  test('a text block without a key inside a keyed container is not a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const block = {
      _type: 'block',
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const calloutKey = keyGenerator()
    const callout = {_type: 'callout', _key: calloutKey, content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout] as never},
    })

    expect(getContainer(snapshot, [{_key: calloutKey}, 'content', 0])).toEqual(
      undefined,
    )
  })
})

describe(`${getContainer.name} with a data path`, () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'section',
          fields: [
            {name: 'metadata', type: 'array', of: [{type: 'meta'}]},
            {
              name: 'body',
              type: 'array',
              of: [{type: 'block'}, {type: 'section'}],
            },
          ],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    defineContainer({type: 'section', arrayField: 'body'}),
  ])

  test('a path into a container field other than its child field resolves to the container', () => {
    const keyGenerator = createTestKeyGenerator()
    const metadataKey = keyGenerator()
    const innerSection = {
      _type: 'section',
      _key: keyGenerator(),
      metadata: [{_type: 'meta', _key: metadataKey}],
      body: [],
    }
    const outerSection = {
      _type: 'section',
      _key: keyGenerator(),
      metadata: [{_type: 'meta', _key: metadataKey}],
      body: [innerSection],
    }
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [outerSection] as never},
    })

    expect(
      getContainer(snapshot, [
        {_key: outerSection._key},
        'metadata',
        {_key: metadataKey},
      ]),
    ).toEqual({node: outerSection, path: [{_key: outerSection._key}]})
    expect(
      getContainer(snapshot, [
        {_key: outerSection._key},
        'body',
        {_key: innerSection._key},
        'metadata',
        {_key: metadataKey},
      ]),
    ).toEqual({
      node: innerSection,
      path: [{_key: outerSection._key}, 'body', {_key: innerSection._key}],
    })
  })
})

describe(`${getContainer.name} with a type that is a text block in one field and a container elsewhere`, () => {
  const schema = compileSchema(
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
        {
          name: 'paragraph',
          fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
    defineContainer({type: 'paragraph', arrayField: 'body'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const nestedParagraph = {
    _type: 'paragraph',
    _key: keyGenerator(),
    children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
    markDefs: [],
    style: 'normal',
    body: [],
  }
  const callout = {
    _type: 'callout',
    _key: keyGenerator(),
    content: [nestedParagraph],
  }
  const rootParagraph = {
    _type: 'paragraph',
    _key: keyGenerator(),
    body: [
      {
        _type: 'block',
        _key: keyGenerator(),
        children: [
          {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ],
  }
  const value = [callout, rootParagraph]
  const snapshot = createTestSnapshot({
    context: {schema, containers, value: value as never},
  })

  test('a text block in the field that renames it is not a container', () => {
    const path = [{_key: callout._key}, 'content', {_key: nestedParagraph._key}]

    expect(resolveContainerAt(snapshot, path)).toEqual(undefined)
    expect(getContainer(snapshot, path)).toEqual(undefined)
  })

  test('the same type at the root is a container', () => {
    const path = [{_key: rootParagraph._key}]

    expect(resolveContainerAt(snapshot, path)).toEqual(
      containers.get('paragraph'),
    )
    expect(getContainer(snapshot, path)).toEqual({node: rootParagraph, path})
  })
})

describe(isEditableContainer.name, () => {
  const testbed = createNodeTraversalTestbed()
  const codeBlockNotRegistered = {
    ...testbed.snapshot,
    context: {
      ...testbed.snapshot.context,
      containers: resolveTestbedContainers(
        testbed.context.schema,
        tableContainers,
      ),
    },
  }

  test('a registered container is an editable container', () => {
    expect(isEditableContainer(testbed.snapshot, [{_key: 'k26'}])).toEqual(true)
    expect(
      isEditableContainer(testbed.snapshot, [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
      ]),
    ).toEqual(true)
  })

  test('a text block or a block object is not an editable container', () => {
    expect(isEditableContainer(testbed.snapshot, [{_key: 'k3'}])).toEqual(false)
    expect(isEditableContainer(testbed.snapshot, [{_key: 'k4'}])).toEqual(false)
  })

  test('a data path is judged as the node that owns the data', () => {
    expect(
      isEditableContainer(testbed.snapshot, [{_key: 'k11'}, 'language']),
    ).toEqual(true)
    expect(
      isEditableContainer(testbed.snapshot, [
        {_key: 'k3'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual(false)
    expect(
      isEditableContainer(codeBlockNotRegistered, [
        {_key: 'k11'},
        'code',
        {_key: 'k8'},
      ]),
    ).toEqual(false)
  })

  test('a path that names no node is not an editable container', () => {
    expect(isEditableContainer(testbed.snapshot, [{_key: 'missing'}])).toEqual(
      false,
    )
    expect(isEditableContainer(testbed.snapshot, [5])).toEqual(false)
    expect(isEditableContainer(testbed.snapshot, [-6])).toEqual(false)
    expect(isEditableContainer(testbed.snapshot, [])).toEqual(false)
  })

  test('a negative index counts from the end', () => {
    expect(isEditableContainer(testbed.snapshot, [-1])).toEqual(true)
    expect(isEditableContainer(testbed.snapshot, [-2])).toEqual(true)
    expect(isEditableContainer(testbed.snapshot, [-4])).toEqual(false)
  })

  describe("a sibling that repeats an earlier sibling's key", () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const image = {_type: 'image', _key: duplicateKey}
    const box = {_type: 'box', _key: duplicateKey, content: []}
    const context = {
      schema: compileSchema(
        defineSchema({
          blockObjects: [
            {name: 'image'},
            {
              name: 'box',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
      ),
      containers: new Map([
        [
          'box',
          {
            kind: 'container' as const,
            type: 'box',
            field: {
              name: 'content',
              type: 'array' as const,
              of: [{type: 'block'}],
            },
          },
        ],
      ]),
    }
    const imageThenBox = createTestSnapshot({
      context: {...context, value: [image, box]},
    })
    const boxThenImage = createTestSnapshot({
      context: {...context, value: [box, image]},
    })

    test('a container at an index is an editable container', () => {
      expect(isEditableContainer(imageThenBox, [1])).toEqual(true)
    })

    test('a container at a negative index is an editable container', () => {
      expect(isEditableContainer(imageThenBox, [-1])).toEqual(true)
    })

    test('a data path on a container at an index is an editable container', () => {
      expect(isEditableContainer(imageThenBox, [1, 'caption'])).toEqual(true)
    })

    test('a block object at an index after a container is not an editable container', () => {
      expect(isEditableContainer(boxThenImage, [1])).toEqual(false)
    })
  })
})

describe(getEnclosingContainer.name, () => {
  const schema = compileSchema(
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
  const containers = resolveTestbedContainers(schema, [
    defineContainer({type: 'table', arrayField: 'rows'}),
    defineContainer({type: 'row', arrayField: 'cells'}),
    defineContainer({type: 'cell', arrayField: 'content'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const tableKey = keyGenerator()
  const rowKey = keyGenerator()
  const cellKey = keyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const rootBlockKey = keyGenerator()
  const rootSpanKey = keyGenerator()
  const snapshot = createTestSnapshot({
    context: {
      schema,
      containers,
      value: [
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
            },
          ],
        },
        {
          _type: 'block',
          _key: rootBlockKey,
          children: [
            {_type: 'span', _key: rootSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ] as never,
    },
  })

  test('a span gets the container holding its text block, not the text block', () => {
    expect(
      getEnclosingContainer(snapshot, [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
    ).toEqual({
      of: [
        {
          type: 'block',
          annotations: [],
          decorators: [],
          inlineObjects: [],
          lists: [],
          styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
        },
      ],
      path: [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
      ],
    })
  })

  test('a text block gets the container holding it', () => {
    expect(
      getEnclosingContainer(snapshot, [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
        'content',
        {_key: blockKey},
      ]),
    ).toEqual({
      of: [
        {
          type: 'block',
          annotations: [],
          decorators: [],
          inlineObjects: [],
          lists: [],
          styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
        },
      ],
      path: [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
      ],
    })
  })

  test('a container registered inside another gets the container above it', () => {
    expect(
      getEnclosingContainer(snapshot, [
        {_key: tableKey},
        'rows',
        {_key: rowKey},
        'cells',
        {_key: cellKey},
      ]),
    ).toEqual({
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
                  type: 'block',
                  annotations: [],
                  decorators: [],
                  inlineObjects: [],
                  lists: [],
                  styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
                },
              ],
            },
          ],
        },
      ],
      path: [{_key: tableKey}, 'rows', {_key: rowKey}],
    })
  })

  test('a node at the document root has no enclosing container', () => {
    expect(getEnclosingContainer(snapshot, [{_key: tableKey}])).toEqual(
      undefined,
    )
    expect(
      getEnclosingContainer(snapshot, [
        {_key: rootBlockKey},
        'children',
        {_key: rootSpanKey},
      ]),
    ).toEqual(undefined)
  })

  test('a path that names no node has no enclosing container', () => {
    expect(getEnclosingContainer(snapshot, [{_key: 'missing'}])).toEqual(
      undefined,
    )
    expect(getEnclosingContainer(snapshot, [])).toEqual(undefined)
  })

  test('a span inside a text block the container field renames gets the container', () => {
    const renamingSchema = compileSchema(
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
    const renamingContainers = resolveTestbedContainers(renamingSchema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const renamingKeyGenerator = createTestKeyGenerator()
    const calloutKey = renamingKeyGenerator()
    const paragraphKey = renamingKeyGenerator()
    const paragraphSpanKey = renamingKeyGenerator()
    const renamingSnapshot = createTestSnapshot({
      context: {
        schema: renamingSchema,
        containers: renamingContainers,
        value: [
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
                    text: 'foo',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ] as never,
      },
    })

    expect(
      getEnclosingContainer(renamingSnapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: paragraphSpanKey},
      ]),
    ).toEqual({
      of: [
        {
          type: 'block',
          name: 'paragraph',
          annotations: [],
          decorators: [],
          inlineObjects: [],
          lists: [],
          styles: [{name: 'normal', title: 'Normal', value: 'normal'}],
        },
      ],
      path: [{_key: calloutKey}],
    })
  })
})
