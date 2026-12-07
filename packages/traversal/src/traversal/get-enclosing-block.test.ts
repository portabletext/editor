// Keep in sync with `packages/editor/src/traversal/get-enclosing-block.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import {getEnclosingBlock} from './get-enclosing-block'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
} from './node-traversal-testbed'

describe(getEnclosingBlock.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('empty path returns undefined', () => {
    expect(getEnclosingBlock(testbed.snapshot, [])).toBeUndefined()
  })

  test('returns the block at the path when it is a block', () => {
    const entry = getEnclosingBlock(testbed.snapshot, [{_key: 'k3'}])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('walks up from a span to its text block', () => {
    const entry = getEnclosingBlock(testbed.snapshot, [
      {_key: 'k3'},
      'children',
      {_key: 'k0'},
    ])
    expect(entry?.node).toBe(testbed.textBlock1)
    expect(entry?.path).toEqual([{_key: 'k3'}])
  })

  test('walks up from a span inside a cell to the cell-internal text block', () => {
    const entry = getEnclosingBlock(testbed.snapshot, [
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

  test('a missing span returns undefined', () => {
    const missingKey = createTestKeyGenerator('missing-')()

    expect(
      getEnclosingBlock(testbed.snapshot, [
        {_key: testbed.textBlock1._key},
        'children',
        {_key: missingKey},
      ]),
    ).toEqual(undefined)
  })

  test("a missing span returns undefined with mode: 'highest'", () => {
    const missingKey = createTestKeyGenerator('missing-')()

    expect(
      getEnclosingBlock(
        testbed.snapshot,
        [{_key: testbed.textBlock1._key}, 'children', {_key: missingKey}],
        {mode: 'highest'},
      ),
    ).toEqual(undefined)
  })

  test('an annotation returns its text block', () => {
    expect(
      getEnclosingBlock(testbed.snapshot, [
        {_key: testbed.textBlock1._key},
        'markDefs',
        {_key: testbed.link1._key},
      ]),
    ).toEqual({
      node: testbed.textBlock1,
      path: [{_key: testbed.textBlock1._key}],
    })
  })

  test('data below an annotation returns its text block', () => {
    const keyGenerator = createTestKeyGenerator('data-')

    expect(
      getEnclosingBlock(testbed.snapshot, [
        {_key: testbed.textBlock1._key},
        'markDefs',
        {_key: testbed.link1._key},
        'details',
        {_key: keyGenerator()},
        'items',
        {_key: keyGenerator()},
      ]),
    ).toEqual({
      node: testbed.textBlock1,
      path: [{_key: testbed.textBlock1._key}],
    })
  })

  test('an annotation on a text block in a cell returns that text block', () => {
    const missingKey = createTestKeyGenerator('missing-')()
    const cellBlockPath = [
      {_key: testbed.table._key},
      'rows',
      {_key: testbed.row1._key},
      'cells',
      {_key: testbed.cell1._key},
      'content',
      {_key: testbed.cellBlock1._key},
    ]

    expect(
      getEnclosingBlock(testbed.snapshot, [
        ...cellBlockPath,
        'markDefs',
        {_key: missingKey},
      ]),
    ).toEqual({node: testbed.cellBlock1, path: cellBlockPath})
  })

  test('a missing block in a container with no content returns undefined', () => {
    const keyGenerator = createTestKeyGenerator()
    const callout = {_type: 'callout', _key: keyGenerator()}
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
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: resolveTestbedContainers(schema, [
          {kind: 'container', type: 'callout', arrayField: 'content'},
        ]),
        value: [callout],
      },
    })

    expect(
      getEnclosingBlock(snapshot, [
        {_key: callout._key},
        'content',
        {_key: keyGenerator()},
      ]),
    ).toEqual(undefined)
  })

  describe('with match', () => {
    test('returns the block at the path if it matches', () => {
      const entry = getEnclosingBlock(testbed.snapshot, [{_key: 'k26'}], {
        match: (node) => node._type === 'table',
      })
      expect(entry?.node).toBe(testbed.table)
      expect(entry?.path).toEqual([{_key: 'k26'}])
    })

    test('walks up to find the closest row from a cell path', () => {
      const entry = getEnclosingBlock(
        testbed.snapshot,
        [{_key: 'k26'}, 'rows', {_key: 'k21'}, 'cells', {_key: 'k17'}],
        {match: (node) => node._type === 'row'},
      )
      expect(entry?.node).toBe(testbed.row1)
      expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k21'}])
    })

    test('walks up to find the closest row from a span-in-cell path', () => {
      const entry = getEnclosingBlock(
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
        {match: (node) => node._type === 'row'},
      )
      expect(entry?.node).toBe(testbed.row1)
      expect(entry?.path).toEqual([{_key: 'k26'}, 'rows', {_key: 'k21'}])
    })

    test('walks up to the table from a deep cell-span path', () => {
      const entry = getEnclosingBlock(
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
        {match: (node) => node._type === 'table'},
      )
      expect(entry?.node).toBe(testbed.table)
      expect(entry?.path).toEqual([{_key: 'k26'}])
    })

    test('returns undefined when no enclosing block matches', () => {
      expect(
        getEnclosingBlock(
          testbed.snapshot,
          [{_key: 'k3'}, 'children', {_key: 'k0'}],
          {match: (node) => node._type === 'table'},
        ),
      ).toBeUndefined()
    })

    test('match receives the path of each candidate', () => {
      const entry = getEnclosingBlock(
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
        {
          match: (_node, path) =>
            path.filter(
              (segment) =>
                typeof segment === 'object' || typeof segment === 'number',
            ).length === 3,
        },
      )
      // 3 keyed segments = the cell
      expect(entry?.node).toBe(testbed.cell1)
      expect(entry?.path).toEqual([
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
      ])
    })

    test('returns nearest matching block when multiple ancestors match', () => {
      const entry = getEnclosingBlock(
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
        {match: (node) => node._type === 'cell' || node._type === 'table'},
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
  })
})

describe(`${getEnclosingBlock.name} in a text block renamed by its container`, () => {
  test('returns the text block that holds a span when a container renames its type', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        decorators: [{name: 'strong'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [
                  {
                    type: 'block',
                    name: 'paragraph',
                    decorators: [{name: 'em'}],
                  },
                ],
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
      context: {
        schema,
        containers,
        value: [{_type: 'callout', _key: calloutKey, content: [paragraph]}],
      },
    })

    expect(
      getEnclosingBlock(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: spanKey},
      ]),
    ).toEqual({
      node: paragraph,
      path: [{_key: calloutKey}, 'content', {_key: paragraphKey}],
    })
  })
})
