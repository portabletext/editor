import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {expect, test} from 'vitest'
import {createBareEditor} from '../../../test-utils/create-bare-editor.test-util'
import {defineContainer} from '../../renderers/renderer.types'
import {resolveContainers} from '../../schema/resolve-containers'
import {normalize, withoutNormalizing} from '../editor/normalize'
import type {EngineOperation} from '../interfaces/operation'
import {inTestChange} from './change.test-utils'
import {normalizeNode} from './normalize-node'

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

test('a keyless insert dirties only its parent', () => {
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

      expect(editor.dirtyPaths).toEqual([[]])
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
      ])
    }),
  )
})

test('keyless inserts in one batch are keyed in document order', () => {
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
      path: [2, '_key'],
      value: 'k3',
      inverse: {type: 'unset', path: [2, '_key']},
    },
    {
      type: 'set',
      path: [1, '_key'],
      value: 'k2',
      inverse: {type: 'unset', path: [1, '_key']},
    },
    {
      type: 'set',
      path: [{_key: 'k2'}, 'children', 0, '_key'],
      value: 'k4',
      inverse: {type: 'unset', path: [{_key: 'k2'}, 'children', 0, '_key']},
    },
    {
      type: 'set',
      path: [{_key: 'k3'}, 'children', 0, '_key'],
      value: 'k5',
      inverse: {type: 'unset', path: [{_key: 'k3'}, 'children', 0, '_key']},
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
      _key: 'k2',
      children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {
      _type: 'block',
      _key: 'k3',
      children: [{_type: 'span', _key: 'k5', text: 'baz', marks: []}],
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
