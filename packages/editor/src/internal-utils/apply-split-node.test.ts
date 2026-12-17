import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {inTestChange} from '../engine/core/change.test-utils'
import {subscribeToOperations} from '../engine/core/operation-channel'
import {createEditor} from '../engine/create-editor'
import {withoutNormalizing} from '../engine/editor/normalize'
import {pointRef} from '../engine/editor/point-ref'
import {rangeRef} from '../engine/editor/range-ref'
import type {EngineOperation} from '../engine/interfaces/operation'
import {resolveContainers} from '../schema/resolve-containers-batch'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {applySplitNode} from './apply-split-node'
import {buildIndexMaps} from './build-index-maps'
import {IndexMap} from './index-map'

describe(applySplitNode.name, () => {
  test('splitting a span inside its text removes the text after the split and inserts it as a new span', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
      },
    ])
    const operations: Array<EngineOperation> = []

    inTestChange(editor, () =>
      withoutNormalizing(editor, () => {
        const unsubscribe = subscribeToOperations(editor, (event) => {
          operations.push(event.operation)
        })
        applySplitNode(
          editor,
          [{_key: blockKey}, 'children', {_key: spanKey}],
          3,
        )
        unsubscribe()
      }),
    )

    expect(operations).toEqual([
      {
        type: 'remove.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        text: 'bar',
      },
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        node: {_type: 'span', _key: 'k2', text: 'bar', marks: []},
        position: 'after',
        inverse: {
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: 'k2'}],
        },
      },
    ])
  })

  test('splitting a span at the end of its text applies no empty `remove.text`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ])
    const operations: Array<EngineOperation> = []

    inTestChange(editor, () =>
      withoutNormalizing(editor, () => {
        const unsubscribe = subscribeToOperations(editor, (event) => {
          operations.push(event.operation)
        })
        applySplitNode(
          editor,
          [{_key: blockKey}, 'children', {_key: spanKey}],
          3,
        )
        unsubscribe()
      }),
    )

    expect(operations).toEqual([
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        node: {_type: 'span', _key: 'k2', text: '', marks: []},
        position: 'after',
        inverse: {
          type: 'unset',
          path: [{_key: blockKey}, 'children', {_key: 'k2'}],
        },
      },
    ])
  })

  test('splitting a span at the end of its text leaves a point ref at the split point on the span that survives normalization', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
      },
    ])
    const fooSpanPath = [{_key: blockKey}, 'children', {_key: fooSpanKey}]
    const ref = pointRef(editor, {path: fooSpanPath, offset: 3})

    inTestChange(editor, () => applySplitNode(editor, fooSpanPath, 3))

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
      },
    ])
    expect(ref.current).toEqual({path: fooSpanPath, offset: 3})
  })

  test('splitting a span at the end of its text keeps a range ref across the split point', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
      },
    ])
    const fooSpanPath = [{_key: blockKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: blockKey}, 'children', {_key: barSpanKey}]
    const ref = rangeRef(editor, {
      anchor: {path: fooSpanPath, offset: 1},
      focus: {path: barSpanPath, offset: 1},
    })

    inTestChange(editor, () => applySplitNode(editor, fooSpanPath, 3))

    expect(ref.current).toEqual({
      anchor: {path: fooSpanPath, offset: 1},
      focus: {path: barSpanPath, offset: 1},
    })
  })

  test('splitting a span at the end of its text keeps a forward selection across the split point', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
      },
    ])
    const fooSpanPath = [{_key: blockKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: blockKey}, 'children', {_key: barSpanKey}]
    editor.snapshot.context.selection = {
      anchor: {path: fooSpanPath, offset: 1},
      focus: {path: barSpanPath, offset: 1},
      backward: false,
    }

    inTestChange(editor, () => applySplitNode(editor, fooSpanPath, 3))

    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: fooSpanPath, offset: 1},
      focus: {path: barSpanPath, offset: 1},
      backward: false,
    })
  })

  test('splitting a span at the end of its text keeps a backward selection across the split point', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
      },
    ])
    const fooSpanPath = [{_key: blockKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: blockKey}, 'children', {_key: barSpanKey}]
    editor.snapshot.context.selection = {
      anchor: {path: barSpanPath, offset: 1},
      focus: {path: fooSpanPath, offset: 1},
      backward: true,
    }

    inTestChange(editor, () => applySplitNode(editor, fooSpanPath, 3))

    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: barSpanPath, offset: 1},
      focus: {path: fooSpanPath, offset: 1},
      backward: true,
    })
  })

  test('a range ref released while the split moves the selection stays released', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor(keyGenerator, [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
      },
    ])
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    editor.snapshot.context.selection = {
      anchor: {path: spanPath, offset: 5},
      focus: {path: spanPath, offset: 5},
      backward: false,
    }
    const ref = rangeRef(editor, {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 1},
    })
    subscribeToOperations(
      editor,
      (event) => {
        if (event.operation.type === 'set.selection') {
          ref.unref()
        }
      },
      {phase: 'before'},
    )

    inTestChange(editor, () => applySplitNode(editor, spanPath, 3))

    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: [{_key: blockKey}, 'children', {_key: 'k2'}], offset: 2},
      focus: {path: [{_key: blockKey}, 'children', {_key: 'k2'}], offset: 2},
      backward: false,
    })
    expect(ref.current).toEqual(null)
    expect(editor.rangeRefs).toEqual(new Set())
  })
})

function createBareEditor(
  keyGenerator: () => string,
  value: Array<PortableTextBlock>,
): PortableTextEditorEngine {
  const schema = compileSchema(defineSchema({}))
  const editor = createEditor() as PortableTextEditorEngine
  const containers = resolveContainers(schema, [])
  const indexMap = new IndexMap()
  buildIndexMaps({schema, containers, value}, {indexMap})

  editor.containers = new Map()
  editor.indexMap = indexMap
  editor.verifiedUniqueChildGroups = new Set()
  editor.snapshot = {
    indexMap,
    context: {
      containers,
      converters: [],
      keyGenerator,
      readOnly: false,
      schema,
      selection: null,
      value,
    },
    decoratorState: {},
  } as PortableTextEditorEngine['snapshot']

  return editor
}
