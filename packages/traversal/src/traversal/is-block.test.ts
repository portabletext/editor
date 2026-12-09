// Keep in sync with `packages/editor/src/traversal/is-block.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getNode} from './get-node'
import {getSpan} from './get-span'
import {getTextBlock} from './get-text-block'
import {getBlock, isBlock} from './is-block'
import {isInline} from './is-inline'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

const depthsSchema = compileSchema(textBlockDepthsSchemaDefinition)
const depthsContainers = resolveTestbedContainers(
  depthsSchema,
  textBlockDepthsContainers,
)

describe(`${isBlock.name} with a compact path to a text block at the root`, () => {
  test('a compact span path (missing key then indexed) is not a block', () => {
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

    expect(isBlock(snapshot, [{_key: 'b0-missing'}, 0])).toEqual(false)
  })
})

describe(`${isBlock.name} with a compact path to a text block inside a callout`, () => {
  test('a compact span path (missing key then indexed) is not a block', () => {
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
      isBlock(snapshot, [{_key: 'c0'}, 'content', {_key: 'b0-missing'}, 0]),
    ).toEqual(false)
  })
})

describe(`${isBlock.name} with a compact path to a text block inside a callout inside a callout`, () => {
  test('a compact span path (missing key then indexed) is not a block', () => {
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
      isBlock(snapshot, [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b0-missing'},
        0,
      ]),
    ).toEqual(false)
  })
})

describe(`${isBlock.name} with a compact path to a text block inside a field with its own sub-schema`, () => {
  test('a compact span path (missing key then indexed) is not a block', () => {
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
      isBlock(snapshot, [{_key: 'n0'}, 'body', {_key: 'b0-missing'}, 0]),
    ).toEqual(false)
  })
})

describe(`${getBlock.name} with a compact path to a text block inside a callout`, () => {
  test('a compact block path (indexed) returns no block', () => {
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

    expect(getBlock(snapshot, [0, 0])).toEqual(undefined)
  })
})

describe(`${getBlock.name} with a compact path to a text block inside a callout inside a callout`, () => {
  test('a compact block path (indexed) returns no block', () => {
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

    expect(getBlock(snapshot, [0, 0, 0])).toEqual(undefined)
  })
})

describe(`${getBlock.name} with a compact path to a text block inside a field with its own sub-schema`, () => {
  test('a compact block path (indexed) returns no block', () => {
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

    expect(getBlock(snapshot, [0, 0])).toEqual(undefined)
  })
})

describe(isBlock.name, () => {
  test('classifies each occurrence by position and hides object payloads', () => {
    const keyGenerator = createTestKeyGenerator()
    const span = {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}
    const nested = {
      _type: 'block',
      _key: keyGenerator(),
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const outer = {
      _type: 'block',
      _key: keyGenerator(),
      children: [nested],
      markDefs: [],
      style: 'normal',
    }
    const snapshot = createTestSnapshot({
      context: {
        value: [span, nested, outer],
      },
    })

    expect(getBlock(snapshot, [0])).toEqual({
      node: span,
      path: [{_key: span._key}],
    })
    expect(getSpan(snapshot, [0])).toEqual(undefined)
    expect(isBlock(snapshot, [1])).toEqual(true)
    expect(isBlock(snapshot, [1, 'style'])).toEqual(true)
    expect(isInline(snapshot, [1, 'children', 0])).toEqual(true)
    expect(isInline(snapshot, [2, 'children', 0])).toEqual(true)
    expect(getTextBlock(snapshot, [2, 'children', 0])).toEqual(undefined)
    expect(getSpan(snapshot, [2, 'children', 0])).toEqual(undefined)
    expect(getNode(snapshot, [2, 'children', 0, 'children', 0])).toEqual({
      node: nested,
      path: [{_key: outer._key}, 'children', {_key: nested._key}],
    })
    expect(getNode(snapshot, [2, 'markDefs', 0])).toEqual({
      node: outer,
      path: [{_key: outer._key}],
    })
    expect(getNode(snapshot, [])).toEqual(undefined)
  })

  test('classifies malformed text payloads by position', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const malformed = {
      _type: 'block',
      _key: keyGenerator(),
      children: [42],
      markDefs: [42],
    }
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              malformed,
              {_type: 'span', _key: keyGenerator(), text: 42},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    })

    expect(isBlock(snapshot, [0])).toEqual(true)
    expect(isInline(snapshot, [0, 'children', 0])).toEqual(true)
    expect(getTextBlock(snapshot, [0, 'children', 0])).toEqual(undefined)
    expect(getSpan(snapshot, [0, 'children', 0])).toEqual(undefined)
    expect(isInline(snapshot, [0, 'children', 1])).toEqual(true)
    expect(getNode(snapshot, [0, 'children', 0, 'children', 0])).toEqual({
      node: malformed,
      path: [{_key: blockKey}, 'children', {_key: malformed._key}],
    })
    expect(getNode(snapshot, [0, 'children', 0, 'markDefs', 0])).toEqual({
      node: malformed,
      path: [{_key: blockKey}, 'children', {_key: malformed._key}],
    })
  })
})

describe(`${isBlock.name} at a path that names no node`, () => {
  test('a missing top-level node is not a block', () => {
    const keyGenerator = createTestKeyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: keyGenerator(),
            children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
          },
        ],
      },
    })

    expect(isBlock(snapshot, [{_key: 'missing'}])).toEqual(false)
  })

  test('a missing node in a callout is not a block', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: depthsSchema,
        containers: depthsContainers,
        value: [{_type: 'callout', _key: calloutKey, content: []}],
      },
    })

    expect(
      isBlock(snapshot, [{_key: calloutKey}, 'content', {_key: 'missing'}]),
    ).toEqual(false)
  })

  test('the empty path is not a block', () => {
    const keyGenerator = createTestKeyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: keyGenerator(),
            children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
          },
        ],
      },
    })

    expect(isBlock(snapshot, [])).toEqual(false)
  })

  test('an index into a block object field names the block object', () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(defineSchema({blockObjects: [{name: 'image'}]})),
        value: [{_type: 'image', _key: imageKey, caption: ['foo']}],
      },
    })

    expect(isBlock(snapshot, [{_key: imageKey}, 'caption', 0])).toEqual(true)
  })

  test('a missing key in a block object field names the block object', () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(defineSchema({blockObjects: [{name: 'image'}]})),
        value: [{_type: 'image', _key: imageKey, markDefs: []}],
      },
    })

    expect(
      isBlock(snapshot, [{_key: imageKey}, 'markDefs', {_key: 'missing'}]),
    ).toEqual(true)
  })
})

describe(`${isBlock.name} and ${getBlock.name} at a data path`, () => {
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
  const cellNotRegistered = {
    ...testbed.snapshot,
    context: {
      ...testbed.snapshot.context,
      containers: resolveTestbedContainers(
        testbed.context.schema,
        tableContainers.slice(0, 2),
      ),
    },
  }
  const cellPath = [
    {_key: 'k26'},
    'rows',
    {_key: 'k21'},
    'cells',
    {_key: 'k17'},
  ]

  test('an annotation path names the text block', () => {
    const path = [{_key: 'k3'}, 'markDefs', {_key: 'mark1'}]

    expect(isBlock(testbed.snapshot, path)).toEqual(true)
    expect(getBlock(testbed.snapshot, path)).toEqual({
      node: testbed.textBlock1,
      path: [{_key: 'k3'}],
    })
  })

  test('an annotation path in a cell names the text block', () => {
    const blockPath = [...cellPath, 'content', {_key: 'k14'}]
    const path = [...blockPath, 'markDefs', {_key: 'mark1'}]

    expect(isBlock(testbed.snapshot, path)).toEqual(true)
    expect(getBlock(testbed.snapshot, path)).toEqual({
      node: testbed.cellBlock1,
      path: blockPath,
    })
  })

  test('a path into a container that is not registered names the container', () => {
    const path = [{_key: 'k11'}, 'code', {_key: 'k8'}]

    expect(isBlock(codeBlockNotRegistered, path)).toEqual(true)
    expect(getBlock(codeBlockNotRegistered, path)).toEqual({
      node: testbed.codeBlock,
      path: [{_key: 'k11'}],
    })
  })

  test('a path into a cell that is not registered names the cell', () => {
    const path = [...cellPath, 'content', {_key: 'k14'}]

    expect(isBlock(cellNotRegistered, path)).toEqual(true)
    expect(getBlock(cellNotRegistered, path)).toEqual({
      node: testbed.cell1,
      path: cellPath,
    })
  })

  test('a field path keeps naming the text block', () => {
    const path = [{_key: 'k3'}, 'style']

    expect(isBlock(testbed.snapshot, path)).toEqual(true)
    expect(getBlock(testbed.snapshot, path)).toEqual({
      node: testbed.textBlock1,
      path: [{_key: 'k3'}],
    })
  })
})

describe(`${getTextBlock.name} with a text block renamed by its container`, () => {
  test('returns a text block whose type a container renames', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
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
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const paragraph = {
      _type: 'paragraph',
      _key: paragraphKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [paragraph]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect(
      getTextBlock(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
      ]),
    ).toEqual({
      node: paragraph,
      path: [{_key: calloutKey}, 'content', {_key: paragraphKey}],
    })
  })

  test('a span in a text block whose type a container renames is inline', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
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
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const paragraph = {
      _type: 'paragraph',
      _key: paragraphKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [paragraph]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    const spanPath = [
      {_key: calloutKey},
      'content',
      {_key: paragraphKey},
      'children',
      {_key: spanKey},
    ]

    expect([isBlock(snapshot, spanPath), isInline(snapshot, spanPath)]).toEqual(
      [false, true],
    )
  })

  test('a node at the root whose type only a container renames is not a text block', () => {
    const keyGenerator = createTestKeyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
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
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const paragraph = {
      _type: 'paragraph',
      _key: paragraphKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [paragraph]},
    })

    expect([
      getTextBlock(snapshot, [{_key: paragraphKey}]),
      getSpan(snapshot, [{_key: paragraphKey}, 'children', {_key: spanKey}]),
      getNode(snapshot, [{_key: paragraphKey}, 'children', {_key: spanKey}]),
    ]).toEqual([
      undefined,
      undefined,
      {node: paragraph, path: [{_key: paragraphKey}]},
    ])
  })
})

describe(`${getTextBlock.name} with the root block name in a container field`, () => {
  test('a node with the root block name in a field that renames the text block is not a text block', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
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
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const block = {
      _type: 'block',
      _key: blockKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect([
      getTextBlock(snapshot, [{_key: calloutKey}, 'content', {_key: blockKey}]),
      getSpan(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
      getNode(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
    ]).toEqual([
      undefined,
      undefined,
      {node: block, path: [{_key: calloutKey}, 'content', {_key: blockKey}]},
    ])
  })

  test('a node with the root block name in a field that declares no text block is not a text block', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {name: 'image'},
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'image'}]}],
          },
        ],
      }),
    )
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const block = {
      _type: 'block',
      _key: blockKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect([
      getTextBlock(snapshot, [{_key: calloutKey}, 'content', {_key: blockKey}]),
      getSpan(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
      getNode(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
    ]).toEqual([
      undefined,
      undefined,
      {node: block, path: [{_key: calloutKey}, 'content', {_key: blockKey}]},
    ])
  })

  test('a node with the root block name in a field that declares an unnamed text block is a text block', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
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
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const block = {
      _type: 'block',
      _key: blockKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect([
      getTextBlock(snapshot, [{_key: calloutKey}, 'content', {_key: blockKey}]),
      getSpan(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]),
    ]).toEqual([
      {
        node: block,
        path: [{_key: calloutKey}, 'content', {_key: blockKey}],
      },
      {
        node: span,
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
      },
    ])
  })
})
