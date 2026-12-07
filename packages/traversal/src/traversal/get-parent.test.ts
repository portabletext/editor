// Keep in sync with `packages/editor/src/traversal/get-parent.test.ts`.
import {compileSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getParent} from './get-parent'
import {createNodeTraversalTestbed} from './node-traversal-testbed'
import {resolveTestbedContainers} from './node-traversal-testbed'

describe(getParent.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('parent of top-level block', () => {
    expect(getParent(testbed.snapshot, [{_key: 'k3'}])).toBeUndefined()
  })

  test('parent of span', () => {
    const entry = getParent(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k0'},
    ])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('parent of row', () => {
    const entry = getParent(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
    ])
    expect(entry?.node).toBe(testbed.table)
    expect(entry?.path).toEqual([{_key: 'k26'}])
  })

  test('parent of cell', () => {
    const entry = getParent(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
    ])
    expect(entry?.node).toBe(testbed.row1)
    expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k21'}])
  })

  test('parent of block inside cell', () => {
    const entry = getParent(testbed.snapshot, [
      {_key: 'k26'},
      'rows',
      {_key: 'k21'},
      'cells',
      {_key: 'k17'},
      'content',
      {_key: 'k14'},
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

  test('parent of span inside cell block', () => {
    const entry = getParent(testbed.snapshot, [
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

  test('parent of code line', () => {
    const entry = getParent(testbed.snapshot, [
      {_key: 'k11'},
      'code',
      {_key: 'k8'},
    ])
    expect(entry?.node).toBe(testbed.codeBlock)
    expect(entry?.path).toEqual([{_key: 'k11'}])
  })

  test('empty path returns undefined', () => {
    expect(getParent(testbed.snapshot, [])).toBeUndefined()
  })

  test('a missing span returns undefined', () => {
    const missingKey = createTestKeyGenerator('missing-')()

    expect(
      getParent(testbed.snapshot, [
        {_key: testbed.textBlock1._key},
        'children',
        {_key: missingKey},
      ]),
    ).toEqual(undefined)
  })

  test('an index past the end returns undefined', () => {
    expect(getParent(testbed.snapshot, [0, 'children', 99])).toEqual(undefined)
  })

  test('a negative index past the start returns undefined', () => {
    expect(getParent(testbed.snapshot, [0, 'children', -4])).toEqual(undefined)
  })

  test('an annotation on a top-level text block returns undefined', () => {
    expect(
      getParent(testbed.snapshot, [
        {_key: testbed.textBlock1._key},
        'markDefs',
        {_key: testbed.link1._key},
      ]),
    ).toEqual(undefined)
  })

  test('an annotation on a text block in a cell returns the cell', () => {
    const missingKey = createTestKeyGenerator('missing-')()

    expect(
      getParent(testbed.snapshot, [
        {_key: testbed.table._key},
        'rows',
        {_key: testbed.row1._key},
        'cells',
        {_key: testbed.cell1._key},
        'content',
        {_key: testbed.cellBlock1._key},
        'markDefs',
        {_key: missingKey},
      ]),
    ).toEqual({
      node: testbed.cell1,
      path: [
        {_key: testbed.table._key},
        'rows',
        {_key: testbed.row1._key},
        'cells',
        {_key: testbed.cell1._key},
      ],
    })
  })
})

describe(`${getParent.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact span path (indexed) returns no parent', () => {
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

    expect(getParent(snapshot, [0, 0])).toEqual(undefined)
  })

  test('inside a callout, a compact span path (indexed) returns no parent', () => {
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

    expect(getParent(snapshot, [0, 'content', 0, 0])).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact span path (indexed) returns no parent', () => {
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

    expect(getParent(snapshot, [0, 'content', 0, 'content', 0, 0])).toEqual(
      undefined,
    )
  })

  test('inside a field with its own sub-schema, a compact span path (indexed) returns no parent', () => {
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

    expect(getParent(snapshot, [0, 'body', 0, 0])).toEqual(undefined)
  })
})

describe(`${getParent.name} with siblings that share a key`, () => {
  test('a parent that is a later sibling with the same key gets its index', () => {
    const schema = compileSchema(textBlockDepthsSchemaDefinition)
    const containers = resolveTestbedContainers(
      schema,
      textBlockDepthsContainers,
    )
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooSpan = {_type: 'span', _key: keyGenerator(), text: 'foo'}
    const barSpan = {_type: 'span', _key: keyGenerator(), text: 'bar'}
    const fooBlock = {_type: 'block', _key: duplicateKey, children: [fooSpan]}
    const barBlock = {_type: 'block', _key: duplicateKey, children: [barSpan]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [fooBlock, barBlock]},
    })

    expect(getParent(snapshot, [1, 'children', {_key: 'k2'}])).toEqual({
      node: barBlock,
      path: [1],
    })
  })
})
