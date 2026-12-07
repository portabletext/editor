// Keep in sync with `packages/editor/src/traversal/get-sibling.test.ts`.
import {compileSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getSibling} from './get-sibling'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
  tableContainers,
} from './node-traversal-testbed'

describe(getSibling.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('empty path returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [], {direction: 'forward'}),
    ).toBeUndefined()
    expect(
      getSibling(testbed.snapshot, [], {direction: 'backward'}),
    ).toBeUndefined()
  })

  test('next sibling of first top-level block', () => {
    const entry = getSibling(testbed.snapshot, [{_key: 'k3'}], {
      direction: 'forward',
    })
    expect(entry?.node).toBe(testbed.image)
    expect(entry?.path).toEqual([{_key: 'k4'}])
  })

  test('previous sibling of second top-level block', () => {
    const entry = getSibling(testbed.snapshot, [{_key: 'k4'}], {
      direction: 'backward',
    })
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('next sibling of last top-level block returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [{_key: 'k26'}], {direction: 'forward'}),
    ).toBeUndefined()
  })

  test('previous sibling of first top-level block returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [{_key: 'k3'}], {direction: 'backward'}),
    ).toBeUndefined()
  })

  test('next sibling of span in text block', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k3'}, 'children', {_key: 'k0'}],
      {direction: 'forward'},
    )
    expect(entry?.node).toBe(testbed.stockTicker1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k1'}])
  })

  test('previous sibling of last span in text block', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k3'}, 'children', {_key: 'k2'}],
      {direction: 'backward'},
    )
    expect(entry?.node).toBe(testbed.stockTicker1)
    expect(entry?.path).toEqual([{_key: 'k3'}, 'children', {_key: 'k1'}])
  })

  test('next sibling of last span in text block returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [{_key: 'k3'}, 'children', {_key: 'k2'}], {
        direction: 'forward',
      }),
    ).toBeUndefined()
  })

  test('previous sibling of first span in text block returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [{_key: 'k3'}, 'children', {_key: 'k0'}], {
        direction: 'backward',
      }),
    ).toBeUndefined()
  })

  test('next sibling of first block in cell', () => {
    const entry = getSibling(
      testbed.snapshot,
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
      ],
      {direction: 'forward'},
    )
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

  test('previous sibling of second block in cell', () => {
    const entry = getSibling(
      testbed.snapshot,
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k16'},
      ],
      {direction: 'backward'},
    )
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

  test('next sibling of last block in cell returns undefined', () => {
    expect(
      getSibling(
        testbed.snapshot,
        [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k17'},
          'content',
          {_key: 'k16'},
        ],
        {direction: 'forward'},
      ),
    ).toBeUndefined()
  })

  test('next sibling of first cell in row', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k17'}],
      {direction: 'forward'},
    )
    expect(entry?.node).toBe(testbed.cell2)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k20'},
    ])
  })

  test('previous sibling of second cell in row', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k20'}],
      {direction: 'backward'},
    )
    expect(entry?.node).toBe(testbed.cell1)
    expect(entry?.path).toEqual([
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
    ])
  })

  test('next sibling of first row in table', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k26'}, 'rows', {_key: 'k21'}],
      {direction: 'forward'},
    )
    expect(entry?.node).toBe(testbed.row2)
    expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k25'}])
  })

  test('previous sibling of second row in table', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k26'}, 'rows', {_key: 'k25'}],
      {direction: 'backward'},
    )
    expect(entry?.node).toBe(testbed.row1)
    expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k21'}])
  })

  test('next sibling of span inside cell block', () => {
    const entry = getSibling(
      testbed.snapshot,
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
      ],
      {direction: 'forward'},
    )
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

  test('previous sibling of inline object inside cell block', () => {
    const entry = getSibling(
      testbed.snapshot,
      [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k14'},
        'children',
        {_key: 'k13'},
      ],
      {direction: 'backward'},
    )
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

  test('out of bounds path returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [{_key: 'nonexistent'}], {
        direction: 'forward',
      }),
    ).toBeUndefined()
    expect(
      getSibling(testbed.snapshot, [{_key: 'nonexistent'}], {
        direction: 'backward',
      }),
    ).toBeUndefined()
  })

  test('next sibling of code line', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k11'}, 'code', {_key: 'k8'}],
      {direction: 'forward'},
    )
    expect(entry?.node).toBe(testbed.codeLine2)
    expect(entry?.path).toEqual([{_key: 'k11'}, 'code', {_key: 'k10'}])
  })

  test('previous sibling of second code line', () => {
    const entry = getSibling(
      testbed.snapshot,
      [{_key: 'k11'}, 'code', {_key: 'k10'}],
      {direction: 'backward'},
    )
    expect(entry?.node).toBe(testbed.codeLine1)
    expect(entry?.path).toEqual([{_key: 'k11'}, 'code', {_key: 'k8'}])
  })

  test('numeric last segment resolves as a literal index', () => {
    const entry = getSibling(testbed.snapshot, [1], {direction: 'forward'})
    expect(entry?.node).toBe(testbed.textBlock2)
    expect(entry?.path).toEqual([{_key: testbed.textBlock2._key}])
  })

  test('out-of-range numeric last segment returns undefined', () => {
    expect(
      getSibling(testbed.snapshot, [99], {direction: 'forward'}),
    ).toBeUndefined()
  })

  test('resolves the anchor when `blockIndexMap` misses', () => {
    // An unmaintained map (e.g. a bare engine) must not hide siblings
    // that exist in the tree. Mirrors the `getNode`/`getChildren`
    // fallback.
    const snapshot = {
      context: testbed.snapshot.context,
      indexMap: new Map<string, number>(),
    }

    const entry = getSibling(snapshot, [{_key: 'k3'}], {direction: 'forward'})
    expect(entry?.node).toBe(testbed.image)
    expect(entry?.path).toEqual([{_key: 'k4'}])
  })

  test('resolves the anchor when `blockIndexMap` disagrees with the tree', () => {
    // A stale map (snapshots pairing a live map with a pre-apply
    // value) previously returned the wrong sibling without
    // verification.
    const snapshot = {
      context: testbed.snapshot.context,
      indexMap: new Map<string, number>([['[_key=="k3"]', 2]]),
    }

    const entry = getSibling(snapshot, [{_key: 'k3'}], {direction: 'forward'})
    expect(entry?.node).toBe(testbed.image)
    expect(entry?.path).toEqual([{_key: 'k4'}])
  })

  test('`match` still applies under a map miss', () => {
    const snapshot = {
      context: testbed.snapshot.context,
      indexMap: new Map<string, number>(),
    }

    const entry = getSibling(snapshot, [{_key: 'k3'}], {
      direction: 'forward',
      match: (node) => node._type === 'block',
    })
    expect(entry?.node).toBe(testbed.textBlock2)
  })
})

describe(`${getSibling.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact span path (indexed) returns no sibling', () => {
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

    expect(getSibling(snapshot, [0, 0], {direction: 'forward'})).toEqual(
      undefined,
    )
  })

  test('inside a callout, a compact span path (indexed) returns no sibling', () => {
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

    expect(
      getSibling(snapshot, [0, 'content', 0, 0], {direction: 'forward'}),
    ).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact span path (indexed) returns no sibling', () => {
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

    expect(
      getSibling(snapshot, [0, 'content', 0, 'content', 0, 0], {
        direction: 'forward',
      }),
    ).toEqual(undefined)
  })

  test('inside a field with its own sub-schema, a compact span path (indexed) returns no sibling', () => {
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

    expect(
      getSibling(snapshot, [0, 'body', 0, 0], {direction: 'forward'}),
    ).toEqual(undefined)
  })
})

describe(`${getSibling.name} at a data path`, () => {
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

  test('an annotation path returns the siblings of the text block', () => {
    const path = [{_key: 'k3'}, 'markDefs', {_key: 'mark1'}]

    expect(getSibling(testbed.snapshot, path, {direction: 'forward'})).toEqual({
      node: testbed.image,
      path: [{_key: 'k4'}],
    })
    expect(getSibling(testbed.snapshot, path, {direction: 'backward'})).toEqual(
      undefined,
    )
  })

  test('an annotation path in a cell returns the siblings of the text block', () => {
    const blockPath = [...cellPath, 'content', {_key: 'k14'}]
    const path = [...blockPath, 'markDefs', {_key: 'mark1'}]

    expect(getSibling(testbed.snapshot, path, {direction: 'forward'})).toEqual({
      node: testbed.cellBlock2,
      path: [...cellPath, 'content', {_key: 'k16'}],
    })
    expect(getSibling(testbed.snapshot, path, {direction: 'backward'})).toEqual(
      undefined,
    )
  })

  test('a path into a container that is not registered returns the siblings of the container', () => {
    const path = [{_key: 'k11'}, 'code', {_key: 'k8'}]

    expect(
      getSibling(codeBlockNotRegistered, path, {direction: 'forward'}),
    ).toEqual({node: testbed.table, path: [{_key: 'k26'}]})
    expect(
      getSibling(codeBlockNotRegistered, path, {direction: 'backward'}),
    ).toEqual({node: testbed.textBlock2, path: [{_key: 'k6'}]})
  })

  test('a path into a cell that is not registered returns the siblings of the cell', () => {
    const path = [...cellPath, 'content', {_key: 'k14'}]

    expect(getSibling(cellNotRegistered, path, {direction: 'forward'})).toEqual(
      {
        node: testbed.cell2,
        path: [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k20'}],
      },
    )
    expect(
      getSibling(cellNotRegistered, path, {direction: 'backward'}),
    ).toEqual(undefined)
  })
})

describe(`${getSibling.name} with siblings that share a key`, () => {
  test('the next sibling with the same key gets its index', () => {
    const schema = compileSchema(textBlockDepthsSchemaDefinition)
    const containers = resolveTestbedContainers(
      schema,
      textBlockDepthsContainers,
    )
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = {_type: 'block', _key: duplicateKey, children: []}
    const barBlock = {_type: 'block', _key: duplicateKey, children: []}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getSibling(snapshot, [0], {direction: 'forward'})).toEqual({
      node: barBlock,
      path: [1],
    })
    expect(getSibling(snapshot, [1], {direction: 'backward'})).toEqual({
      node: fooBlock,
      path: [{_key: 'k0'}],
    })
  })
})
