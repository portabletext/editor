import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {getNode, hasNode, walkPath} from '@portabletext/traversal'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
} from '../../test-utils/node-traversal-testbed'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {resolveSelection, selectionHasInvalidPath} from './apply-selection'

describe(resolveSelection.name, () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [{name: 'image'}],
      inlineObjects: [
        {name: 'stock-ticker', fields: [{name: 'symbol', type: 'string'}]},
      ],
    }),
  )

  test('Scenario: Ambiguous offset inside text block', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockKey,
                _type: 'block',
                children: [
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: 'foo',
                  },
                  {
                    _key: keyGenerator(),
                    _type: 'stock-ticker',
                  },
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: 'bar',
                  },
                ],
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockKey}],
          // Could point to either before or after the inline object
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}],
          // Could point to either before or after the inline object
          offset: 3,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
    })
  })

  test('Scenario: Offset right before inline object', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockKey,
                _type: 'block',
                children: [
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: "'",
                  },
                  {
                    _key: keyGenerator(),
                    _type: 'stock-ticker',
                  },
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: "foo'",
                  },
                ],
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}],
          offset: 1,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
    })
  })

  test("Scenario: Block object offset that doesn't exist", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockObjectKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockObjectKey,
                _type: 'image',
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockObjectKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockObjectKey}],
          offset: 3,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}], offset: 0},
      focus: {path: [{_key: 'k0'}], offset: 0},
    })
  })

  test("Scenario: Child that doesn't exist", () => {
    const keyGenerator = createTestKeyGenerator()

    const blockKey = keyGenerator()
    const removedChildKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockKey,
                _type: 'block',
                children: [
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: 'foobar',
                  },
                ],
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: removedChildKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: removedChildKey}],
          offset: 3,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k2'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k2'}], offset: 0},
    })
  })

  test("Scenario: Span offset that doesn't exist", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockKey,
                _type: 'block',
                children: [
                  {
                    _key: spanKey,
                    _type: 'span',
                    text: 'foo',
                  },
                ],
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
    })
  })

  test("Scenario: Inline object offset that doesn't exist", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const inlineObjectKey = keyGenerator()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema,
            containers: new Map(),
            value: [
              {
                _key: blockKey,
                _type: 'block',
                children: [
                  {_key: keyGenerator(), _type: 'span', text: 'foo'},
                  {
                    _key: inlineObjectKey,
                    _type: 'stock-ticker',
                    symbol: 'AAPL',
                  },
                  {
                    _key: keyGenerator(),
                    _type: 'span',
                    text: 'bar',
                  },
                ],
              },
            ],
          },
        }),
      },
      {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: inlineObjectKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: inlineObjectKey}],
          offset: 3,
        },
      },
    )

    expect(range).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
    })
  })

  test('Scenario: Block-level offset inside an editable container', () => {
    const {context, codeBlock, codeLine1, codeSpan1} =
      createNodeTraversalTestbed()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema: context.schema,
            containers: context.containers,
            value: context.value,
          },
        }),
      },
      {
        anchor: {
          path: [{_key: codeBlock._key}, 'code', {_key: codeLine1._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: codeBlock._key}, 'code', {_key: codeLine1._key}],
          offset: 2,
        },
      },
    )

    expect(range).toEqual({
      anchor: {
        path: [
          {_key: codeBlock._key},
          'code',
          {_key: codeLine1._key},
          'children',
          {_key: codeSpan1._key},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: codeBlock._key},
          'code',
          {_key: codeLine1._key},
          'children',
          {_key: codeSpan1._key},
        ],
        offset: 2,
      },
    })
  })

  test('Scenario: Collapsed block-level offset inside an editable container', () => {
    const {context, codeBlock, codeLine1, codeSpan1} =
      createNodeTraversalTestbed()

    const range = resolveSelection(
      {
        snapshot: createTestSnapshot({
          context: {
            schema: context.schema,
            containers: context.containers,
            value: context.value,
          },
        }),
      },
      {
        anchor: {
          path: [{_key: codeBlock._key}, 'code', {_key: codeLine1._key}],
          offset: 3,
        },
        focus: {
          path: [{_key: codeBlock._key}, 'code', {_key: codeLine1._key}],
          offset: 3,
        },
      },
    )

    expect(range).toEqual({
      anchor: {
        path: [
          {_key: codeBlock._key},
          'code',
          {_key: codeLine1._key},
          'children',
          {_key: codeSpan1._key},
        ],
        offset: 3,
      },
      focus: {
        path: [
          {_key: codeBlock._key},
          'code',
          {_key: codeLine1._key},
          'children',
          {_key: codeSpan1._key},
        ],
        offset: 3,
      },
    })
  })
})

const depthsSchema = compileSchema(textBlockDepthsSchemaDefinition)
const depthsContainers = resolveTestbedContainers(
  depthsSchema,
  textBlockDepthsContainers,
)

describe(`${resolveSelection.name} with a compact path to a text block at the root`, () => {
  test('a range with a valid anchor and a focus at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
          focus: {path: [0, 0], offset: 2},
        },
      ),
    ).toEqual(null)
  })

  test('a range with an anchor at a compact span path (indexed) and a valid focus resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 0], offset: 1},
          focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 2},
        },
      ),
    ).toEqual(null)
  })

  test('a point at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
    })

    expect(
      resolveSelection(
        {snapshot},
        {anchor: {path: [0, 0], offset: 1}, focus: {path: [0, 0], offset: 1}},
      ),
    ).toEqual(null)
  })
})

describe(`${resolveSelection.name} with a compact path to a text block inside a callout`, () => {
  test('a range with a valid anchor and a focus at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 1,
          },
          focus: {path: [0, 'content', 0, 0], offset: 2},
        },
      ),
    ).toEqual(null)
  })

  test('a range with an anchor at a compact span path (indexed) and a valid focus resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'content', 0, 0], offset: 1},
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 2,
          },
        },
      ),
    ).toEqual(null)
  })

  test('a point at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'content', 0, 0], offset: 1},
          focus: {path: [0, 'content', 0, 0], offset: 1},
        },
      ),
    ).toEqual(null)
  })
})

describe(`${resolveSelection.name} with a compact path to a text block inside a callout inside a callout`, () => {
  test('a range with a valid anchor and a focus at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 1,
          },
          focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 2},
        },
      ),
    ).toEqual(null)
  })

  test('a range with an anchor at a compact span path (indexed) and a valid focus resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 2,
          },
        },
      ),
    ).toEqual(null)
  })

  test('a point at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
          focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
        },
      ),
    ).toEqual(null)
  })
})

describe(`${resolveSelection.name} with a compact path to a text block inside a field with its own sub-schema`, () => {
  test('a range with a valid anchor and a focus at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 1,
          },
          focus: {path: [0, 'body', 0, 0], offset: 2},
        },
      ),
    ).toEqual(null)
  })

  test('a range with an anchor at a compact span path (indexed) and a valid focus resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'body', 0, 0], offset: 1},
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 2,
          },
        },
      ),
    ).toEqual(null)
  })

  test('a point at a compact span path (indexed) resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'body', 0, 0], offset: 1},
          focus: {path: [0, 'body', 0, 0], offset: 1},
        },
      ),
    ).toEqual(null)
  })
})

describe(selectionHasInvalidPath.name, () => {
  test('missing nodes are addressable while adjacent keyed segments are invalid', () => {
    const keyGenerator = createTestKeyGenerator()
    const missingKey = keyGenerator()
    const childKey = keyGenerator()
    const snapshot = createTestSnapshot({})
    const missingPath = [{_key: missingKey}, 'children', {_key: childKey}]
    const invalidPath = [{_key: missingKey}, {_key: childKey}]

    expect(walkPath(snapshot, missingPath)).toEqual({
      status: 'missing',
      nodes: [],
      siblings: [],
      segmentIndex: 0,
    })
    expect(walkPath(snapshot, invalidPath)).toEqual({status: 'invalid'})
    expect(getNode(snapshot, missingPath)).toEqual(undefined)
    expect(getNode(snapshot, invalidPath)).toEqual(undefined)
    expect(hasNode(snapshot, missingPath)).toEqual(false)
    expect(hasNode(snapshot, invalidPath)).toEqual(false)
    expect(
      selectionHasInvalidPath(
        {snapshot},
        {
          anchor: {path: missingPath, offset: 0},
          focus: {path: missingPath, offset: 0},
        },
      ),
    ).toEqual(false)
    expect(
      selectionHasInvalidPath(
        {snapshot},
        {
          anchor: {path: invalidPath, offset: 0},
          focus: {path: invalidPath, offset: 0},
        },
      ),
    ).toEqual(true)
  })

  test('a field under a span is addressable data, not an invalid path', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo'}],
          },
        ],
      },
    })
    const path = [{_key: blockKey}, 'children', {_key: spanKey}, 'text']
    expect(walkPath(snapshot, path).status).toEqual('found')
    expect(getNode(snapshot, path)).toEqual({
      node: {_type: 'span', _key: 'k1', text: 'foo'},
      path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
    })
    expect(hasNode(snapshot, path)).toEqual(true)
    expect(
      selectionHasInvalidPath(
        {snapshot},
        {
          anchor: {path, offset: 0},
          focus: {path, offset: 0},
        },
      ),
    ).toEqual(false)
  })
})

describe(`${resolveSelection.name} at a field point`, () => {
  test('a root field point on an empty root is kept as given', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [], offset: 0},
          focus: {path: [], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
    })
  })

  test('a root field point with a non-zero offset on an empty root resolves to nothing', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [], offset: 1},
          focus: {path: [], offset: 1},
        },
      ),
    ).toEqual(null)
  })

  test('a root field point on a non-empty root resolves to nothing', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [], offset: 0},
          focus: {path: [], offset: 0},
        },
      ),
    ).toEqual(null)
  })

  test('a container field point on an empty container field is kept as given', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [],
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
          focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
    })
  })

  test('a container field point on a container with a missing field is kept as given', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: calloutKey,
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
          focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
    })
  })

  test('a container field point on a nested empty container field is kept as given', () => {
    const keyGenerator = createTestKeyGenerator()
    const outerKey = keyGenerator()
    const innerKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: outerKey,
            content: [
              {
                _type: 'callout',
                _key: innerKey,
                content: [],
              },
            ],
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {
            path: [{_key: outerKey}, 'content', {_key: innerKey}, 'content'],
            offset: 0,
          },
          focus: {
            path: [{_key: outerKey}, 'content', {_key: innerKey}, 'content'],
            offset: 0,
          },
        },
      ),
    ).toEqual({
      anchor: {
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
        offset: 0,
      },
    })
  })

  test('a container field point on a populated container field descends to its first leaf', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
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
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
          focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'children', {_key: 'k2'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'children', {_key: 'k2'}],
        offset: 0,
      },
    })
  })

  test('a container field point with a non-zero offset falls back to the container node', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [],
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: calloutKey}, 'content'], offset: 1},
          focus: {path: [{_key: calloutKey}, 'content'], offset: 1},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}], offset: 0},
      focus: {path: [{_key: 'k0'}], offset: 0},
    })
  })

  test('a non-child field on an empty container resolves to the container node, not a field point', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [],
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: calloutKey}, 'title'], offset: 0},
          focus: {path: [{_key: calloutKey}, 'title'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}], offset: 0},
      focus: {path: [{_key: 'k0'}], offset: 0},
    })
  })

  test('a container field point addressed by numeric index canonicalizes the owner path', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [],
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [0, 'content'], offset: 0},
          focus: {path: [0, 'content'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
    })
  })

  test('a text block `children` field is not a field point even when empty', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    })

    expect(
      resolveSelection(
        {snapshot},
        {
          anchor: {path: [{_key: blockKey}, 'children'], offset: 0},
          focus: {path: [{_key: blockKey}, 'children'], offset: 0},
        },
      ),
    ).toEqual({
      anchor: {path: [{_key: 'k0'}], offset: 0},
      focus: {path: [{_key: 'k0'}], offset: 0},
    })
  })
})
