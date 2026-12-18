import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {getNode} from '@portabletext/traversal'
import {expect, test, vi} from 'vitest'
import {createBareEditor} from '../../../test-utils/create-bare-editor.test-util'
import {buildIndexMaps} from '../../internal-utils/build-index-maps'
import {IndexMap} from '../../internal-utils/index-map'
import {defineContainer} from '../../renderers/renderer.types'
import {resolveContainers} from '../../schema/resolve-containers'
import {normalize, withoutNormalizing} from '../editor/normalize'
import type {EngineOperation} from '../interfaces/operation'
import {inTestChange} from './change.test-utils'
import {getSiblings, normalizeNode} from './normalize-node'

vi.mock('@portabletext/traversal', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@portabletext/traversal')>()
  return {
    ...actual,
    getNode: vi.fn(actual.getNode),
  }
})

vi.mock('./normalize-node', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./normalize-node')>()
  return {
    ...actual,
    getSiblings: vi.fn(actual.getSiblings),
  }
})

test('a non-object root entry emits only an unset', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )
  editor.snapshot.context.value.push('oops' as never)
  const operations: Array<EngineOperation> = []
  const apply = editor.apply
  editor.apply = (operation) => {
    operations.push(structuredClone(operation))
    return apply(operation)
  }

  inTestChange(editor, () => normalizeNode(editor, ['oops' as never, [1]]))

  expect(operations).toEqual([
    {
      type: 'unset',
      path: [1],
    },
  ])
  expect(editor.snapshot.context.value).toEqual([
    {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
  ])
})

test('a non-object child emits only an unset', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const value = [
    {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
  ] as Array<PortableTextBlock>
  const editor = createBareEditor(value, keyGenerator)
  const block = value[0] as {children: Array<unknown>}
  block.children.unshift(42)
  const operations: Array<EngineOperation> = []
  const apply = editor.apply
  editor.apply = (operation) => {
    operations.push(structuredClone(operation))
    return apply(operation)
  }

  inTestChange(editor, () =>
    normalizeNode(editor, [42 as never, [{_key: blockKey}, 'children', 0]]),
  )

  expect(operations).toEqual([
    {
      type: 'unset',
      path: [{_key: blockKey}, 'children', 0],
    },
  ])
  expect(editor.snapshot.context.value).toEqual([
    {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
  ])
})

test('a removed path is not re-queued', () => {
  const keyGenerator = createTestKeyGenerator()
  const firstBlockKey = keyGenerator()
  const firstSpanKey = keyGenerator()
  const secondBlockKey = keyGenerator()
  const secondSpanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _type: 'block',
        _key: firstBlockKey,
        children: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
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
    keyGenerator,
  )
  editor.snapshot.context.value.splice(1, 0, 'oops' as never)

  withoutNormalizing(editor, () => {
    inTestChange(editor, () => normalizeNode(editor, ['oops' as never, [1]]))

    expect(editor.dirtyPaths).toEqual([[]])
  })
})

test('a typeless child gets no bracketing span at root', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const childKey = keyGenerator()
  const editor = createBareEditor(
    [{_key: blockKey, children: [{_key: childKey, text: 'foo'}]}] as never,
    keyGenerator,
  )
  const operations: Array<EngineOperation> = []
  const apply = editor.apply
  editor.apply = (operation) => {
    operations.push(structuredClone(operation))
    return apply(operation)
  }
  inTestChange(editor, () => normalize(editor, {force: true}))
  expect(operations).toEqual([
    {
      type: 'set',
      path: [{_key: 'k0'}, '_type'],
      value: 'block',
      inverse: {type: 'unset', path: [{_key: 'k0'}, '_type']},
    },
    {
      type: 'set',
      path: [{_key: 'k0'}, 'children', {_key: 'k1'}, '_type'],
      value: 'span',
      inverse: {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}, '_type'],
      },
    },
    {
      type: 'set',
      path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'marks'],
      value: [],
      inverse: {
        type: 'unset',
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'marks'],
      },
    },
    {
      type: 'set',
      path: [{_key: 'k0'}, 'markDefs'],
      value: [],
      inverse: {type: 'unset', path: [{_key: 'k0'}, 'markDefs']},
    },
    {
      type: 'set',
      path: [{_key: 'k0'}, 'style'],
      value: 'normal',
      inverse: {type: 'unset', path: [{_key: 'k0'}, 'style']},
    },
  ])
})

test('a typeless child gets no bracketing span in a callout', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const childKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _type: 'callout',
        _key: keyGenerator(),
        content: [{_key: blockKey, children: [{_key: childKey, text: 'foo'}]}],
      },
    ] as never,
    keyGenerator,
  )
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
  editor.snapshot.context.schema = schema
  editor.snapshot.context.containers = resolveContainers(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
  ])
  const operations: Array<EngineOperation> = []
  const apply = editor.apply
  editor.apply = (operation) => {
    operations.push(structuredClone(operation))
    return apply(operation)
  }
  inTestChange(editor, () => normalize(editor, {force: true}))
  expect(operations).toEqual([
    {
      type: 'set',
      path: [{_key: 'k2'}, 'content', {_key: 'k0'}, '_type'],
      value: 'block',
      inverse: {
        type: 'unset',
        path: [{_key: 'k2'}, 'content', {_key: 'k0'}, '_type'],
      },
    },
    {
      type: 'set',
      path: [
        {_key: 'k2'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
        '_type',
      ],
      value: 'span',
      inverse: {
        type: 'unset',
        path: [
          {_key: 'k2'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          '_type',
        ],
      },
    },
    {
      type: 'set',
      path: [
        {_key: 'k2'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
        'marks',
      ],
      value: [],
      inverse: {
        type: 'unset',
        path: [
          {_key: 'k2'},
          'content',
          {_key: 'k0'},
          'children',
          {_key: 'k1'},
          'marks',
        ],
      },
    },
    {
      type: 'set',
      path: [{_key: 'k2'}, 'content', {_key: 'k0'}, 'markDefs'],
      value: [],
      inverse: {
        type: 'unset',
        path: [{_key: 'k2'}, 'content', {_key: 'k0'}, 'markDefs'],
      },
    },
    {
      type: 'set',
      path: [{_key: 'k2'}, 'content', {_key: 'k0'}, 'style'],
      value: 'normal',
      inverse: {
        type: 'unset',
        path: [{_key: 'k2'}, 'content', {_key: 'k0'}, 'style'],
      },
    },
  ])
})

test('a keyless insert is keyed and queues the repair writes under its parent', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'insert',
        path: [{_key: blockKey}],
        node: {
          _type: 'block',
          _key: undefined as unknown as string,
          children: [
            {
              _type: 'span',
              _key: undefined as unknown as string,
              text: 'bar',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        position: 'after',
      })

      expect(editor.dirtyPaths).toEqual([
        [],
        [{_key: 'k2'}, 'children', 0],
        [{_key: 'k2'}],
        [{_key: 'k2'}, 'children', {_key: 'k3'}],
      ])
    }),
  )
})

test('a first key dirties the keyed path and its subtree', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const value = [
    {
      _type: 'block',
      _key: blockKey,
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {
      _type: 'block',
      children: [
        {_type: 'span', text: 'bar', marks: []},
        {_type: 'span', text: 'baz', marks: ['em']},
      ],
      markDefs: [],
      style: 'normal',
    },
  ] as Array<PortableTextBlock>
  const editor = createBareEditor(value, keyGenerator)

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({type: 'set', path: [1, '_key'], value: 'k2'})

      expect(editor.dirtyPaths).toEqual([
        [],
        [{_key: 'k2'}, 'children', 0],
        [{_key: 'k2'}, 'children', 1],
        [{_key: 'k2'}],
        [{_key: 'k2'}, 'children', {_key: 'k2'}],
        [{_key: 'k2'}, 'children', {_key: 'k3'}],
      ])
    }),
  )
})

test('keyless inserts in one batch are keyed in the order they were applied', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )
  const operations: Array<EngineOperation> = []
  const apply = editor.apply
  editor.apply = (operation) => {
    if (operation.type === 'set') {
      operations.push(structuredClone(operation))
    }
    return apply(operation)
  }

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'insert',
        path: [{_key: blockKey}],
        node: {
          _type: 'block',
          _key: undefined as unknown as string,
          children: [
            {
              _type: 'span',
              _key: undefined as unknown as string,
              text: 'baz',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        position: 'after',
      })
      editor.apply({
        type: 'insert',
        path: [{_key: blockKey}],
        node: {
          _type: 'block',
          _key: undefined as unknown as string,
          children: [
            {
              _type: 'span',
              _key: undefined as unknown as string,
              text: 'bar',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        position: 'after',
      })
    }),
  )

  expect(operations).toEqual([
    {
      type: 'set',
      path: [1, '_key'],
      value: 'k2',
      inverse: {type: 'unset', path: [1, '_key']},
    },
    {
      type: 'set',
      path: [{_key: 'k2'}, 'children', 0, '_key'],
      value: 'k3',
      inverse: {type: 'unset', path: [{_key: 'k2'}, 'children', 0, '_key']},
    },
    {
      type: 'set',
      path: [1, '_key'],
      value: 'k4',
      inverse: {type: 'unset', path: [1, '_key']},
    },
    {
      type: 'set',
      path: [{_key: 'k4'}, 'children', 0, '_key'],
      value: 'k5',
      inverse: {type: 'unset', path: [{_key: 'k4'}, 'children', 0, '_key']},
    },
  ])
  expect(editor.snapshot.context.value).toEqual([
    {
      _type: 'block',
      _key: 'k0',
      children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {
      _type: 'block',
      _key: 'k4',
      children: [{_type: 'span', _key: 'k5', text: 'bar', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {
      _type: 'block',
      _key: 'k2',
      children: [{_type: 'span', _key: 'k3', text: 'baz', marks: []}],
      markDefs: [],
      style: 'normal',
    },
  ])
})

test('a deferred group fills the text of an inserted span before a later text edit', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const insertedSpanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )
  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        position: 'after',
        node: {
          _key: insertedSpanKey,
          _type: 'span',
          marks: ['strong'],
        } as never,
      })
      editor.apply({
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: insertedSpanKey}],
        offset: 0,
        text: 'bar',
      })
    }),
  )
  expect(editor.snapshot.context.value).toEqual([
    {
      _key: blockKey,
      _type: 'block',
      children: [
        {_key: spanKey, _type: 'span', text: 'foo', marks: []},
        {_key: insertedSpanKey, _type: 'span', text: 'bar', marks: ['strong']},
      ],
      markDefs: [],
      style: 'normal',
    },
  ])
})

test('a deferred group gives a node a new key when a local write sets its `_key` to an empty string', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const editor = createBareEditor(
    [{_key: blockKey, _type: 'image'}],
    keyGenerator,
  )
  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'set',
        path: [{_key: blockKey}, '_key'],
        value: '',
      })
      expect(editor.snapshot.context.value).toEqual([
        {_key: 'k1', _type: 'image'},
      ])
    }),
  )
})

test('a typeless keyed block gets its type, and its keyed children get type and text, in one deferred group', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )
  const insertedBlockKey = keyGenerator()
  const insertedSpanKey = keyGenerator()
  const insertedSecondSpanKey = keyGenerator()
  let valueAfterInsert: unknown

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'insert',
        path: [{_key: blockKey}],
        position: 'after',
        node: {
          _key: insertedBlockKey,
          children: [
            {_key: insertedSpanKey},
            {_key: insertedSecondSpanKey, text: 'bar'},
          ],
        } as never,
      })
      valueAfterInsert = editor.snapshot.context.value
    }),
  )

  expect(valueAfterInsert).toEqual([
    {
      _key: blockKey,
      _type: 'block',
      children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {
      _key: insertedBlockKey,
      _type: 'block',
      children: [
        {_key: insertedSpanKey, _type: 'span', text: ''},
        {_key: insertedSecondSpanKey, _type: 'span', text: 'bar'},
      ],
    },
  ])
})

test('an undo replay inside a deferred group leaves a keyless insert unrepaired until normalization resumes', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createBareEditor(
    [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    keyGenerator,
  )
  let valueAfterReplay: unknown

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.applyContext.push(Object.freeze({kind: 'undo'}))
      try {
        editor.apply({
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          node: {_type: 'image', title: 'bar'} as never,
        })
        valueAfterReplay = editor.snapshot.context.value
      } finally {
        editor.applyContext.pop()
      }
    }),
  )

  expect(valueAfterReplay).toEqual([
    {
      _key: blockKey,
      _type: 'block',
      children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {_type: 'image', title: 'bar'},
  ])
  expect(editor.snapshot.context.value).toEqual([
    {
      _key: blockKey,
      _type: 'block',
      children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {_key: 'k2', _type: 'image', title: 'bar'},
  ])
})

test('a primed index map and unique-group verdict stay correct across a colliding `_key` write in a deferred group', () => {
  const keyGenerator = createTestKeyGenerator()
  const firstKey = keyGenerator()
  const secondKey = keyGenerator()
  const editor = createBareEditor(
    [
      {_key: firstKey, _type: 'image', title: 'foo'},
      {_key: secondKey, _type: 'image', title: 'bar'},
    ],
    keyGenerator,
  )
  inTestChange(editor, () => normalize(editor, {force: true}))
  expect([...editor.verifiedUniqueChildGroups]).toEqual([''])
  let valueAfterWrite: unknown
  let verifiedAfterWrite: Array<string> = []
  let indexMapAfterWrite: Array<[string, number]> = []
  let freshIndexMap: Array<[string, number]> = []
  let secondImageEntry: unknown

  inTestChange(editor, () =>
    withoutNormalizing(editor, () => {
      editor.apply({
        type: 'set',
        path: [{_key: secondKey}, '_key'],
        value: firstKey,
      })
      valueAfterWrite = editor.snapshot.context.value
      verifiedAfterWrite = [...editor.verifiedUniqueChildGroups]
      indexMapAfterWrite = [...editor.indexMap].sort()
      const fresh = new IndexMap()
      buildIndexMaps(editor.snapshot.context, {indexMap: fresh})
      freshIndexMap = [...fresh].sort()
      secondImageEntry = getNode(editor.snapshot, [{_key: 'k2'}])
    }),
  )

  expect(valueAfterWrite).toEqual([
    {_key: firstKey, _type: 'image', title: 'foo'},
    {_key: 'k2', _type: 'image', title: 'bar'},
  ])
  expect(verifiedAfterWrite).toEqual([])
  expect(indexMapAfterWrite).toEqual([
    ['[_key=="k0"]', 0],
    ['[_key=="k2"]', 1],
  ])
  expect(indexMapAfterWrite).toEqual(freshIndexMap)
  expect(secondImageEntry).toEqual({
    node: {_key: 'k2', _type: 'image', title: 'bar'},
    path: [{_key: 'k2'}],
  })
})

test('the validity pass makes the same node lookups and sibling-array reads for a keystroke in a 10-block and in a 2,000-block document', () => {
  const reads: Array<{nodes: number; siblings: number}> = []

  for (const blockCount of [10, 2000]) {
    const keyGenerator = createTestKeyGenerator()
    const blockKeys = Array.from({length: blockCount}, () => keyGenerator())
    const spanKeys = Array.from({length: blockCount}, () => keyGenerator())
    const editor = createBareEditor(
      blockKeys.map((blockKey, index) => ({
        _key: blockKey,
        _type: 'block',
        children: [
          {_key: spanKeys[index]!, _type: 'span', text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      })),
      keyGenerator,
    )
    inTestChange(editor, () =>
      withoutNormalizing(editor, () => {
        vi.mocked(getNode).mockClear()
        vi.mocked(getSiblings).mockClear()
        editor.apply({
          type: 'insert.text',
          path: [
            {_key: blockKeys[blockCount - 1]!},
            'children',
            {_key: spanKeys[blockCount - 1]!},
          ],
          offset: 3,
          text: 'bar',
        })
        reads.push({
          nodes: vi.mocked(getNode).mock.calls.length,
          siblings: countSiblingsRead(),
        })
      }),
    )
  }

  expect(reads).toEqual([
    {nodes: 1, siblings: 0},
    {nodes: 1, siblings: 0},
  ])
})

test('the validity pass makes the same node lookups and sibling-array reads for a three-action group in a 10-block and in a 2,000-block document', () => {
  const reads: Array<{nodes: number; siblings: number}> = []

  for (const blockCount of [10, 2000]) {
    const keyGenerator = createTestKeyGenerator()
    const blockKeys = Array.from({length: blockCount}, () => keyGenerator())
    const spanKeys = Array.from({length: blockCount}, () => keyGenerator())
    const editor = createBareEditor(
      blockKeys.map((blockKey, index) => ({
        _key: blockKey,
        _type: 'block',
        children: [
          {_key: spanKeys[index]!, _type: 'span', text: 'foo', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      })),
      keyGenerator,
    )
    const lastBlockKey = blockKeys[blockCount - 1]!
    const lastSpanKey = spanKeys[blockCount - 1]!
    const insertedSpanKey = keyGenerator()

    inTestChange(editor, () => {
      withoutNormalizing(editor, () => {
        vi.mocked(getNode).mockClear()
        vi.mocked(getSiblings).mockClear()
        editor.apply({
          type: 'insert',
          path: [{_key: lastBlockKey}, 'children', {_key: lastSpanKey}],
          position: 'after',
          node: {_key: insertedSpanKey, _type: 'span', marks: []} as never,
        })
        editor.apply({
          type: 'insert.text',
          path: [{_key: lastBlockKey}, 'children', {_key: insertedSpanKey}],
          offset: 0,
          text: 'bar',
        })
        editor.apply({
          type: 'set',
          path: [{_key: lastBlockKey}, 'style'],
          value: 'h1',
        })
        reads.push({
          nodes: vi.mocked(getNode).mock.calls.length,
          siblings: countSiblingsRead(),
        })
      })
    })
  }

  expect(reads).toEqual([
    {nodes: 4, siblings: 0},
    {nodes: 4, siblings: 0},
  ])
})

function countSiblingsRead(): number {
  return vi
    .mocked(getSiblings)
    .mock.results.reduce(
      (total, result) =>
        total + (result.type === 'return' ? (result.value?.length ?? 0) : 0),
      0,
    )
}
