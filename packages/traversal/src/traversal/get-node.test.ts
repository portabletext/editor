// Keep in sync with `packages/editor/src/traversal/get-node.test.ts`.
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
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

describe(getNode.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('empty path', () => {
    expect(getNode(testbed.snapshot, [])).toBeUndefined()
  })

  test('text block', () => {
    const entry = getNode(testbed.snapshot, [{_key: 'k3'}])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('span', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k0'},
    ])
    expect(entry?.node).toBe(testbed.span1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k0'}])
  })

  test('inline object', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k1'},
    ])
    expect(entry?.node).toBe(testbed.stockTicker1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k1'}])
  })

  test('block object', () => {
    const entry = getNode(testbed.snapshot, [{_key: 'k4'}])
    expect(entry?.node).toBe(testbed.image)
    expect(entry?.path).toEqual([{_key: 'k4'}])
  })

  test('second text block', () => {
    const entry = getNode(testbed.snapshot, [{_key: 'k6'}])
    expect(entry?.node).toBe(testbed.textBlock2)
    expect(entry?.path).toEqual([{_key: 'k6'}])
  })

  test('out of bounds', () => {
    expect(getNode(testbed.snapshot, [{_key: 'nonexistent'}])).toBeUndefined()
  })

  test('a segment with a number `_key` after a span field names nothing', () => {
    expect(
      getNode(testbed.snapshot, [
        {_key: 'k3'},
        'children',
        {_key: 'k0'},
        'text',
        {_key: 1 as unknown as string},
      ]),
    ).toEqual(undefined)
  })

  test('code block', () => {
    const entry = getNode(testbed.snapshot, [{_key: 'k11'}])
    expect(entry?.node).toBe(testbed.codeBlock)
    expect(entry?.path).toEqual([{_key: 'k11'}])
  })

  test('code block -> first line', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k11'},
      'code',
      {_key: 'k8'},
    ])
    expect(entry?.node).toBe(testbed.codeLine1)
    expect(entry?.path).toEqual([{_key: 'k11'}, 'code', {_key: 'k8'}])
  })

  test('code block -> second line', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k11'},
      'code',
      {_key: 'k10'},
    ])
    expect(entry?.node).toBe(testbed.codeLine2)
    expect(entry?.path).toEqual([{_key: 'k11'}, 'code', {_key: 'k10'}])
  })

  test('code block -> line -> span', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k11'},
      'code',
      {_key: 'k8'},
      'children',
      {_key: 'k7'},
    ])
    expect(entry?.node).toBe(testbed.codeSpan1)
    expect(entry?.path).toEqual([
      {_key: 'k11'},
      'code',
      {_key: 'k8'},
      'children',
      {_key: 'k7'},
    ])
  })

  test('table -> row', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
    ])
    expect(entry?.node).toBe(testbed.row1)
    expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k21'}])
  })

  test('table -> row -> first cell', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
    ])
    expect(entry?.node).toBe(testbed.cell1)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
    ])
  })

  test('table -> row -> second cell', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k20'},
    ])
    expect(entry?.node).toBe(testbed.cell2)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k20'},
    ])
  })

  test('cell -> first block', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
    ])
    expect(entry?.node).toBe(testbed.cellBlock1)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
    ])
  })

  test('cell -> second block', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k16'},
    ])
    expect(entry?.node).toBe(testbed.cellBlock2)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k16'},
    ])
  })

  test('span inside cell block', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
      'children',
      {_key: 'k12'},
    ])
    expect(entry?.node).toBe(testbed.cellSpan1)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
      'children',
      {_key: 'k12'},
    ])
  })

  test('inline object inside cell block', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
      'children',
      {_key: 'k13'},
    ])
    expect(entry?.node).toBe(testbed.stockTicker2)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
      'children',
      {_key: 'k13'},
    ])
  })

  test('second row', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k25'},
    ])
    expect(entry?.node).toBe(testbed.row2)
    expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k25'}])
  })

  test('node inside a container that is not registered returns the container', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    expect(
      getNode(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers: tableOnly},
        },
        [{_key: 'k11'}, 'code', {_key: 'k8'}],
      ),
    ).toEqual({node: testbed.codeBlock, path: [{_key: 'k11'}]})
  })
})

describe(`${getNode.name} at a path into data returns the node that owns it`, () => {
  const testbed = createNodeTraversalTestbed()

  test('a span inside a container that is not registered', () => {
    const tableOnly = resolveTestbedContainers(
      testbed.context.schema,
      tableContainers,
    )
    expect(
      getNode(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers: tableOnly},
        },
        [{_key: 'k11'}, 'code', {_key: 'k10'}, 'children', {_key: 'k9'}],
      ),
    ).toEqual({node: testbed.codeBlock, path: [{_key: 'k11'}]})
  })

  test('a block inside a container that is not registered, nested in registered containers', () => {
    const containers = resolveTestbedContainers(testbed.context.schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
    ])
    expect(
      getNode(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers},
        },
        [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
          'content',
          {_key: 'k16'},
        ],
      ),
    ).toEqual({
      node: testbed.cell1,
      path: [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k17'}],
    })
  })

  test('a span inside a container that is not registered, nested in registered containers', () => {
    const containers = resolveTestbedContainers(testbed.context.schema, [
      {kind: 'container', type: 'table', arrayField: 'rows'},
      {kind: 'container', type: 'row', arrayField: 'cells'},
    ])
    expect(
      getNode(
        {
          ...testbed.snapshot,
          context: {...testbed.snapshot.context, containers},
        },
        [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
          'content',
          {_key: 'k14'},
          'children',
          {_key: 'k12'},
          'text',
        ],
      ),
    ).toEqual({
      node: testbed.cell1,
      path: [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k17'}],
    })
  })

  test('an annotation on a text block inside registered containers', () => {
    expect(
      getNode(testbed.snapshot, [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toEqual({
      node: testbed.cellBlock1,
      path: [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
      ],
    })
  })

  test('nested arrays in a block object', () => {
    expect(getNode(testbed.snapshot, [{_key: 'k4'}, 'data', 0, 0])).toEqual({
      node: testbed.image,
      path: [{_key: 'k4'}],
    })
  })

  test('a keyed entry in nested arrays in a span inside registered containers', () => {
    expect(
      getNode(testbed.snapshot, [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k12'},
        'data',
        0,
        {_key: 'k0'},
      ]),
    ).toEqual({
      node: testbed.cellSpan1,
      path: [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k12'},
      ],
    })
  })
})

describe(`${getNode.name} strips trailing field-name segments`, () => {
  const testbed = createNodeTraversalTestbed()

  test('block-object path with trailing primitive field returns the block path', () => {
    // `image` is a block object. A path that points into a primitive
    // field of the block resolves to the block node itself; the
    // returned path identifies the block, not the field.
    const entry = getNode(testbed.snapshot, [{_key: 'k4'}, 'caption'])
    expect(entry?.node).toBe(testbed.image)
    expect(entry?.path).toEqual([{_key: 'k4'}])
  })

  test('span path with trailing `text` returns the span path', () => {
    // `span1` has a primitive `text` field. A path that points into
    // it resolves to the span itself.
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k0'},
      'text',
    ])
    expect(entry?.node).toBe(testbed.span1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k0'}])
  })

  test('inline-object path with trailing primitive field returns the inline-object path', () => {
    // `stockTicker1` is an inline object. A path that points into
    // any field of it resolves to the inline object itself.
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k1'},
      'symbol',
    ])
    expect(entry?.node).toBe(testbed.stockTicker1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k1'}])
  })

  test('returned path round-trips through `getNode`', () => {
    // A second `getNode` call against the returned path resolves to
    // the same node — the path is a stable identifier.
    const first = getNode(testbed.snapshot, [{_key: 'k4'}, 'caption'])
    const second = getNode(testbed.snapshot, first?.path ?? [])
    expect(second?.node).toBe(testbed.image)
    expect(second?.path).toEqual([{_key: 'k4'}])
  })

  test('annotation path returns the text block that owns `markDefs`', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'markDefs',
      {_key: 'mark1'},
    ])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('annotation path with trailing field returns the text block that owns `markDefs`', () => {
    const entry = getNode(testbed.snapshot, [
      {_key: 'k3'},
      'markDefs',
      {_key: 'mark1'},
      'href',
    ])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('a range after the structural child field returns `undefined`', () => {
    expect(
      getNode(testbed.snapshot, [{_key: 'k3'}, 'children', [0, 1], 0]),
    ).toBeUndefined()
  })

  test('an indexed path into a registered container whose child field is missing returns `undefined`', () => {
    const {code: _code, ...codeBlock} = testbed.codeBlock
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [codeBlock]},
    }

    expect(getNode(snapshot, [{_key: 'k11'}, 'code', 0])).toBeUndefined()
  })

  test('a keyed path into a registered container whose child field is missing returns `undefined`', () => {
    const {code: _code, ...codeBlock} = testbed.codeBlock
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [codeBlock]},
    }

    expect(
      getNode(snapshot, [{_key: 'k11'}, 'code', {_key: 'k8'}]),
    ).toBeUndefined()
  })

  test('an indexed path into a registered container whose child field is not an array returns `undefined`', () => {
    const codeBlock = {...testbed.codeBlock, code: 'foo'}
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [codeBlock]},
    }

    expect(getNode(snapshot, [{_key: 'k11'}, 'code', 0])).toBeUndefined()
  })

  test('a keyed path into a registered container whose child field is not an array returns `undefined`', () => {
    const codeBlock = {...testbed.codeBlock, code: 'foo'}
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [codeBlock]},
    }

    expect(
      getNode(snapshot, [{_key: 'k11'}, 'code', {_key: 'k8'}]),
    ).toBeUndefined()
  })

  test('an indexed path into a text block whose `children` is missing returns `undefined`', () => {
    const {children: _children, ...textBlock} = testbed.textBlock2
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [textBlock]},
    }

    expect(getNode(snapshot, [{_key: 'k6'}, 'children', 0])).toBeUndefined()
  })

  test('a keyed path into a text block whose `children` is missing returns `undefined`', () => {
    const {children: _children, ...textBlock} = testbed.textBlock2
    const snapshot = {
      ...testbed.snapshot,
      context: {...testbed.snapshot.context, value: [textBlock]},
    }

    expect(
      getNode(snapshot, [{_key: 'k6'}, 'children', {_key: 'k5'}]),
    ).toBeUndefined()
  })

  test('descends into a container whose array field is named markDefs', () => {
    // A container registered with `arrayField: 'markDefs'` makes
    // `'markDefs'` a structural field. The walker consults each
    // descent's field name (not a hardcoded list), so the path
    // resolves to the child inside the container.
    const child = {_key: 'm0', _type: 'note'}
    const containerBlock = {
      _key: 'b0',
      _type: 'sidebar',
      markDefs: [child],
    }
    const snapshot = {
      ...testbed.snapshot,
      context: {
        ...testbed.snapshot.context,
        value: [containerBlock],
        containers: new Map([
          [
            'sidebar',
            {
              kind: 'container' as const,
              type: 'sidebar',
              field: {name: 'markDefs', of: [{name: 'note'}]} as never,
            },
          ],
        ]),
      },
      indexMap: new Map([['[_key=="b0"]', 0]]),
    }
    const entry = getNode(snapshot, [{_key: 'b0'}, 'markDefs', {_key: 'm0'}])
    expect(entry?.node).toBe(child)
    expect(entry?.path).toEqual([{_key: 'b0'}, 'markDefs', {_key: 'm0'}])
  })
})

describe(`${getNode.name} keeps numeric segments for keyless nodes`, () => {
  const testbed = createNodeTraversalTestbed()
  const keylessSpan1 = {_type: 'span', text: 'foo', marks: []}
  const keylessSpan2 = {_type: 'span', text: 'bar', marks: []}
  const keylessBlock1 = {
    _type: 'block',
    children: [keylessSpan1],
    markDefs: [],
  }
  const keylessBlock2 = {
    _type: 'block',
    children: [keylessSpan2],
    markDefs: [],
  }
  const snapshot = {
    context: {
      ...testbed.snapshot.context,
      value: [keylessBlock1, keylessBlock2] as never,
    },
    indexMap: new Map<string, number>(),
  }

  test('numeric input resolves and stays numeric', () => {
    const entry = getNode(snapshot, [1, 'children', 0])
    expect(entry?.node).toBe(keylessSpan2)
    expect(entry?.path).toEqual([1, 'children', 0])
  })

  test('a `{_key: undefined}` segment names nothing', () => {
    expect(
      getNode(snapshot, [
        {_key: undefined as unknown as string},
        'children',
        {_key: undefined as unknown as string},
      ]),
    ).toEqual(undefined)
  })

  test('a `{_key: undefined}` child segment below an indexed block names nothing', () => {
    expect(
      getNode(snapshot, [
        0,
        'children',
        {_key: undefined as unknown as string},
      ]),
    ).toEqual(undefined)
  })

  test('keyed segments stay keyed below a keyless ancestor', () => {
    const keyedSpan = {_key: 'k100', _type: 'span', text: 'baz', marks: []}
    const mixedSnapshot = {
      context: {
        ...testbed.snapshot.context,
        value: [{_type: 'block', children: [keyedSpan], markDefs: []}] as never,
      },
      indexMap: new Map<string, number>(),
    }
    const entry = getNode(mixedSnapshot, [0, 'children', {_key: 'k100'}])
    expect(entry?.node).toBe(keyedSpan)
    expect(entry?.path).toEqual([0, 'children', {_key: 'k100'}])
  })
})

describe(`${getNode.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact span path (indexed) resolves nothing', () => {
    const value = [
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
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(getNode(snapshot, [0, 0])).toEqual(undefined)
  })

  test('inside a callout, a compact span path (indexed) resolves nothing', () => {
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
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(getNode(snapshot, [0, 'content', 0, 0])).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact span path (indexed) resolves nothing', () => {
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
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(getNode(snapshot, [0, 'content', 0, 'content', 0, 0])).toEqual(
      undefined,
    )
  })

  test('inside a field with its own sub-schema, a compact span path (indexed) resolves nothing', () => {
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
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(getNode(snapshot, [0, 'body', 0, 0])).toEqual(undefined)
  })
})

describe(`${getNode.name} with siblings that share a key`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('the first sibling with a key keeps its keyed segment', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = textBlock(duplicateKey, keyGenerator(), 'foo')
    const barBlock = textBlock(duplicateKey, keyGenerator(), 'bar')
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getNode(snapshot, [0])).toEqual({
      node: fooBlock,
      path: [{_key: 'k0'}],
    })
    expect(getNode(snapshot, [{_key: 'k0'}])).toEqual({
      node: fooBlock,
      path: [{_key: 'k0'}],
    })
  })

  test('a later sibling with the same key gets its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = textBlock(duplicateKey, keyGenerator(), 'foo')
    const barBlock = textBlock(duplicateKey, keyGenerator(), 'bar')
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getNode(snapshot, [1])).toEqual({node: barBlock, path: [1]})
    expect(getNode(snapshot, [-1])).toEqual({node: barBlock, path: [1]})
  })

  test('a data path on a later sibling with the same key gets its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = textBlock(duplicateKey, keyGenerator(), 'foo')
    const barBlock = textBlock(duplicateKey, keyGenerator(), 'bar')
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getNode(snapshot, [1, 'style'])).toEqual({
      node: barBlock,
      path: [1],
    })
  })

  test('a child of a later sibling with the same key keeps its own key below the index', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = textBlock(duplicateKey, keyGenerator(), 'foo')
    const barBlock = textBlock(duplicateKey, keyGenerator(), 'bar')
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getNode(snapshot, [1, 'children', {_key: 'k2'}])).toEqual({
      node: barBlock.children[0],
      path: [1, 'children', {_key: 'k2'}],
    })
  })

  test('a later sibling with the same key inside a callout gets its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = textBlock(duplicateKey, keyGenerator(), 'foo')
    const barBlock = textBlock(duplicateKey, keyGenerator(), 'bar')
    const callout = {
      _type: 'callout',
      _key: calloutKey,
      content: [fooBlock, barBlock],
    }
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect(getNode(snapshot, [{_key: 'k0'}, 'content', 1])).toEqual({
      node: barBlock,
      path: [{_key: 'k0'}, 'content', 1],
    })
    expect(getNode(snapshot, [{_key: 'k0'}, 'content', 0])).toEqual({
      node: fooBlock,
      path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
    })
  })

  test('a keyless node gets its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlock = textBlock(keyGenerator(), keyGenerator(), 'foo')
    const keylessBlock = {
      _type: 'block',
      children: [{_type: 'span', _key: keyGenerator(), text: 'bar'}],
      markDefs: [],
      style: 'normal',
    }
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: [fooBlock, keylessBlock] as never,
      },
    })

    expect(getNode(snapshot, [1])).toEqual({node: keylessBlock, path: [1]})
  })
})

function textBlock(key: string, spanKey: string, text: string) {
  return {
    _type: 'block',
    _key: key,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}

describe(`${getNode.name} in a text block renamed by its container`, () => {
  test('returns a span in a text block whose type a container renames', () => {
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
      getNode(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: spanKey},
      ]),
    ).toEqual({
      node: span,
      path: [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: spanKey},
      ],
    })
  })
})
