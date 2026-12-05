import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {createActor} from 'xstate'
import {withChange, type ChangeCause} from '../engine/core/change'
import {createEditor} from '../engine/create-editor'
import type {EngineOperation} from '../engine/interfaces/operation'
import {transformRange} from '../engine/range/transform-range'
import {BlockIndexMap} from '../internal-utils/block-index-map'
import {buildIndexMaps} from '../internal-utils/build-index-maps'
import type {Container} from '../renderers/renderer.types'
import {
  resolveContainers,
  resolveContainersRich,
} from '../schema/resolve-containers-batch'
import {
  createNodeTraversalTestbed,
  tableContainers,
} from '../traversal/node-traversal-testbed'
import type {Decoration} from '../types/editor'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {EditorSchema} from './editor-schema'
import {rangeDecorationsMachine} from './range-decorations-machine'

vi.mock('../internal-utils/build-index-maps', {spy: true})
vi.mock('../engine/range/transform-range', {spy: true})

describe(rangeDecorationsMachine.id, () => {
  test('Scenario: a null prop decoration does not report that it moved', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)
    const onMoved = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: null, onMoved},
      ],
    })

    expect(onMoved).not.toHaveBeenCalled()
    expect(actor.getSnapshot().context.editorEngine.decoratedRanges).toEqual([])
  })

  test('Scenario: an equal prop resupply skips reassigning `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const selectionB = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 4},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const decorateAtReady = actor.getSnapshot().context.decorate.fn

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: selectionA},
      ],
    })
    const decorateAfterFirstSupply = actor.getSnapshot().context.decorate.fn
    expect(decorateAfterFirstSupply).not.toBe(decorateAtReady)

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: selectionA},
      ],
    })
    expect(actor.getSnapshot().context.decorate.fn).toBe(
      decorateAfterFirstSupply,
    )

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: selectionB},
      ],
    })
    expect(actor.getSnapshot().context.decorate.fn).not.toBe(
      decorateAfterFirstSupply,
    )
  })

  test('Scenario: a fully unchanged registered resupply skips reassigning `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const selectionB = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 4},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range: selectionA}],
    })
    const decorateAfterFirstSupply = actor.getSnapshot().context.decorate.fn

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range: selectionA}],
    })
    expect(actor.getSnapshot().context.decorate.fn).toBe(
      decorateAfterFirstSupply,
    )

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range: selectionB}],
    })
    expect(actor.getSnapshot().context.decorate.fn).not.toBe(
      decorateAfterFirstSupply,
    )
  })

  test('Scenario: a change that only inserts text skips reassigning `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {
          component: () => null as never,
          selection: {
            anchor: {path: spanPath, offset: 3},
            focus: {path: spanPath, offset: 6},
          },
        },
      ],
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn
    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'insert.text', path: spanPath, offset: 0, text: 'x'},
    ])

    expect(actor.getSnapshot().context.decorate.fn).toBe(decorateAfterUpdate)
  })

  test('Scenario: a change that moves a span key from one block to another skips reassigning `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const sharedSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const editorEngine = createBareEngine([
      {
        ...block(fooBlockKey, fooSpanKey, 'foo'),
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: sharedSpanKey, text: 'baz', marks: ['strong']},
        ],
      },
      block(barBlockKey, barSpanKey, 'bar'),
    ])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {
          component: () => null as never,
          selection: {
            anchor: {path: fooSpanPath, offset: 0},
            focus: {path: fooSpanPath, offset: 2},
          },
        },
      ],
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn
    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'unset',
        path: [{_key: fooBlockKey}, 'children', {_key: sharedSpanKey}],
      },
      {
        type: 'insert',
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        position: 'after',
        node: {_type: 'span', _key: sharedSpanKey, text: 'qux', marks: []},
      },
    ])

    expect(actor.getSnapshot().context.decorate.fn).toBe(decorateAfterUpdate)
  })

  test('Scenario: removing a source that contributed no decorated ranges skips reassigning `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'empty',
      kind: 'registered',
      rangeDecorations: [],
    })
    const decorateAfterEmptySupply = actor.getSnapshot().context.decorate.fn

    actor.send({type: 'source removed', sourceKey: 'empty'})

    expect(actor.getSnapshot().context.decorate.fn).toBe(
      decorateAfterEmptySupply,
    )
  })

  test('Scenario: removing a source that contributed decorated ranges reassigns `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'live',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range: selectionA}],
    })
    const decorateAfterLiveSupply = actor.getSnapshot().context.decorate.fn

    actor.send({type: 'source removed', sourceKey: 'live'})

    expect(actor.getSnapshot().context.decorate.fn).not.toBe(
      decorateAfterLiveSupply,
    )
  })

  test('Scenario: a redundant update() does not resurrect a decoration killed by an edit, and does not re-deliver its `newRange: null` mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const selectionB = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 4},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
      },
    ])

    expect(decoratedRangeIds(actor)).toEqual([])
    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: selectionA,
        newRange: null,
        contentTouched: true,
        origin: 'local',
      },
    ])

    // A redundant `update()` resupplying the same (now stale) selection,
    // before the consumer has observed the `newRange: null` mapping.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    expect(decoratedRangeIds(actor)).toEqual([])
    expect(on).toHaveBeenCalledTimes(1)

    // A deliberate re-anchor (a genuinely different selection) revives it.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{...registration, range: selectionB}],
    })

    expect(decoratedRangeIds(actor)).toEqual(['a'])
  })

  test('Scenario: a redundant update() with the original selection does not resurrect a decoration killed after moving', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    // Move it: inserting text before the range shifts both endpoints, so
    // the live range (unbeknownst to the consumer) is no longer
    // `selectionA`.
    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenNthCalledWith(1, [
      {
        id: 'a',
        previousRange: selectionA,
        newRange: movedSelectionA,
        contentTouched: false,
        origin: 'local',
      },
    ])

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
      },
    ])

    expect(on).toHaveBeenCalledTimes(2)
    expect(on).toHaveBeenNthCalledWith(2, [
      {
        id: 'a',
        previousRange: movedSelectionA,
        newRange: null,
        contentTouched: true,
        origin: 'local',
      },
    ])

    // A redundant `update()` resupplying the original (never-moved)
    // range: the consumer never observed the intervening mapping that
    // moved it, so this isn't a deliberate re-anchor either.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    expect(decoratedRangeIds(actor)).toEqual([])
    expect(on).toHaveBeenCalledTimes(2)
  })

  test('Scenario: a redundant update() resupplying the range a decoration died under (after moving) does not resurrect it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const selectionB = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 4},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    // Move it: inserting text before the range shifts both endpoints away
    // from `selectionA`, the range this `id` was registered with.
    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
      },
    ])

    // A redundant `update()` resupplying the range it died under - not the
    // originally configured `selectionA`, but the live position at time of
    // death - is exactly as stale.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{...registration, range: movedSelectionA}],
    })

    expect(decoratedRangeIds(actor)).toEqual([])

    // A range different from both the configured and the died-under one
    // is a deliberate re-anchor: it revives.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{...registration, range: selectionB}],
    })

    expect(decoratedRangeIds(actor)).toEqual(['a'])
  })

  test('Scenario: a resupplied death range carrying extra own keys (e.g. `backward`) does not resurrect the decoration', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
      backward: true,
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
      },
    ])

    expect(decoratedRangeIds(actor)).toEqual([])

    // The exact death range, but with `backward: true` added back (as a
    // freshly captured editor selection would carry): same anchor and
    // focus, one extra own key.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {...registration, range: {...movedSelectionA, backward: true}},
      ],
    })

    expect(decoratedRangeIds(actor)).toEqual([])
  })

  test('Scenario: dropping a killed id then re-adding it with the same range revives it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
      },
    ])

    // Drop it: the next `update()` omits `a` entirely, not just its range.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [],
    })

    // Re-add it with the same range it died under. Coming back after a
    // drop is a fresh registration, not a redundant resupply, so it
    // revives even though the range matches the tombstone.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    expect(decoratedRangeIds(actor)).toEqual(['a'])
  })

  test('Scenario: swapping the `render` reference in an `update()` after a move keeps the live position', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const renderOne = () => null as never
    const renderTwo = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: renderOne, range: selectionA},
      ],
    })

    // Move it: inserting text before the range shifts both endpoints away
    // from `selectionA`, the range this `id` was registered with.
    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    // Resupply the original (still-configured) range with a new `render`:
    // the range half of the reconciliation carries the live, moved
    // position over; the render half still adopts the new reference.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: renderTwo, range: selectionA},
      ],
    })

    const decoratedRange = actor
      .getSnapshot()
      .context.editorEngine.decoratedRanges.find(
        (candidate) => (candidate.rangeDecoration as {id?: string}).id === 'a',
      )
    expect({
      anchor: decoratedRange?.anchor,
      focus: decoratedRange?.focus,
      render: (decoratedRange?.rangeDecoration as {render?: unknown})?.render,
    }).toEqual({...movedSelectionA, render: renderTwo})
  })

  test('Scenario: resupplying the original range with extra own keys (e.g. `backward`) after a move keeps the live position', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range: selectionA}],
    })

    // Move it: inserting text before the range shifts both endpoints away
    // from `selectionA`, the range this `id` was registered with.
    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    // Same anchor/focus as the original config, but with `backward: true`
    // added, as a captured editor selection would carry: not a re-anchor.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {
          id: 'a',
          type: 'range',
          render,
          range: {...selectionA, backward: true},
        },
      ],
    })

    const decoratedRange = actor
      .getSnapshot()
      .context.editorEngine.decoratedRanges.find(
        (candidate) => (candidate.rangeDecoration as {id?: string}).id === 'a',
      )
    expect({
      anchor: decoratedRange?.anchor,
      focus: decoratedRange?.focus,
    }).toEqual(movedSelectionA)
  })

  test("Scenario: each registration's `on` handler only receives its own decoration's mapping", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const onFirst = vi.fn()
    const onSecond = vi.fn()
    const render = () => null as never
    const firstRegistration: Decoration = {
      id: 'first',
      type: 'range',
      render,
      range: selectionA,
    }
    const secondRegistration: Decoration = {
      id: 'second',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'first',
      kind: 'registered',
      rangeDecorations: [firstRegistration],
      on: onFirst,
    })
    actor.send({
      type: 'source updated',
      sourceKey: 'second',
      kind: 'registered',
      rangeDecorations: [secondRegistration],
      on: onSecond,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    expect(onFirst).toHaveBeenCalledTimes(1)
    expect(onFirst).toHaveBeenCalledWith([
      {
        id: 'first',
        previousRange: selectionA,
        newRange: movedSelectionA,
        contentTouched: false,
        origin: 'local',
      },
    ])
    expect(onSecond).toHaveBeenCalledTimes(1)
    expect(onSecond).toHaveBeenCalledWith([
      {
        id: 'second',
        previousRange: selectionA,
        newRange: movedSelectionA,
        contentTouched: false,
        origin: 'local',
      },
    ])
  })

  test("Scenario: removing a decoration's own first character delivers a mapping with `contentTouched: true`", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'remove.text',
        path: spanPath,
        offset: 3,
        text: 'd',
      },
    ])

    const shrunkRange = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 5},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: shrunkRange,
        contentTouched: true,
        origin: 'local',
      },
    ])
  })

  test('Scenario: a removal starting before a decorated range and extending into it delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'remove.text',
        path: spanPath,
        offset: 1,
        text: 'bcd',
      },
    ])

    const shiftedRange = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 3},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: shiftedRange,
        contentTouched: true,
        origin: 'local',
      },
    ])
  })

  test('Scenario: a `remove.text` straddling a collapsed decoration delivers a mapping with `contentTouched: false`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 4},
      focus: {path: spanPath, offset: 4},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'remove.text',
        path: spanPath,
        offset: 3,
        text: 'def',
      },
    ])

    const shiftedRange = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 3},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: shiftedRange,
        contentTouched: false,
        origin: 'local',
      },
    ])
  })

  test("Scenario: an `insert.text` exactly at a range's own start delivers a mapping with `contentTouched: false`", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 3,
        text: 'XY',
      },
    ])

    const shiftedRange = {
      anchor: {path: spanPath, offset: 5},
      focus: {path: spanPath, offset: 8},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: shiftedRange,
        contentTouched: false,
        origin: 'local',
      },
    ])
  })

  test("Scenario: an `insert.text` exactly at a range's own end delivers no event at all", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 6,
        text: 'XY',
      },
    ])

    expect(on).not.toHaveBeenCalled()
  })

  test("Scenario: a `remove.text` ending exactly at a range's own start delivers a mapping with `contentTouched: false`", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'remove.text',
        path: spanPath,
        offset: 1,
        text: 'bc',
      },
    ])

    const shiftedRange = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 4},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: shiftedRange,
        contentTouched: false,
        origin: 'local',
      },
    ])
  })

  test('Scenario: a field change on an ancestor of a decorated range touches it only when the field leads to the range', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'foo bar baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockKey}, 'style'], value: 'h1'},
    ])

    expect(on).not.toHaveBeenCalled()

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [...spanPath, 'marks'], value: ['strong']},
    ])

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenLastCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: range,
        contentTouched: true,
        origin: 'local',
      },
    ])

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: spanKey, text: 'abcdefghij', marks: []}],
      },
    ])

    expect(on).toHaveBeenCalledTimes(2)
    expect(on).toHaveBeenLastCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: range,
        contentTouched: true,
        origin: 'local',
      },
    ])

    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockCKey = keyGenerator()
    const spanCKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const crossBlockRange = {
      anchor: {
        path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
        offset: 2,
      },
    }
    const crossBlockEditorEngine = createBareEngine([
      block(blockAKey, spanAKey, 'foo'),
      block(blockCKey, spanCKey, 'bar'),
      block(blockBKey, spanBKey, 'baz'),
    ])
    const crossBlockActor = startReadyActor(crossBlockEditorEngine)

    const crossBlockOn = vi.fn()
    crossBlockActor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'b', type: 'range', render, range: crossBlockRange},
      ],
      on: crossBlockOn,
    })

    applyChange(crossBlockEditorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockAKey}, 'style'], value: 'h1'},
    ])
    applyChange(crossBlockEditorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockBKey}, 'style'], value: 'h1'},
    ])

    expect(crossBlockOn).not.toHaveBeenCalled()

    applyChange(crossBlockEditorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockCKey}, 'style'], value: 'h1'},
    ])

    expect(crossBlockOn).toHaveBeenCalledTimes(1)
    expect(crossBlockOn).toHaveBeenCalledWith([
      {
        id: 'b',
        previousRange: crossBlockRange,
        newRange: crossBlockRange,
        contentTouched: true,
        origin: 'local',
      },
    ])
  })

  test('Scenario: a field change on the block holding a missing range edge does not touch the range', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: blockAKey}, 'children', {_key: 'missing'}],
        offset: 0,
      },
      focus: {
        path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(blockAKey, spanAKey, 'foo'),
      block(blockBKey, spanBKey, 'bar'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockAKey}, 'style'], value: 'h1'},
    ])

    expect(on).not.toHaveBeenCalled()
  })

  test('Scenario: a field change on a block that is itself a range edge touches the range', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const range = {
      anchor: {path: [{_key: blockAKey}], offset: 0},
      focus: {path: [{_key: blockBKey}], offset: 0},
    }
    const editorEngine = createBareEngine([
      block(blockAKey, spanAKey, 'foo'),
      block(blockBKey, spanBKey, 'bar'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set', path: [{_key: blockBKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'local',
          },
        ],
      ],
    ])
  })

  test('Scenario: an edit inside a range that an earlier edit in the same change shifted delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 4},
      focus: {path: spanPath, offset: 7},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'foo bar baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range}],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'insert.text', path: spanPath, offset: 0, text: 'xxxx'},
      {type: 'insert.text', path: spanPath, offset: 9, text: 'x'},
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: {
              anchor: {path: spanPath, offset: 8},
              focus: {path: spanPath, offset: 12},
            },
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: removing a block before a cross-block range delivers no mapping when its key sorts between the range blocks', () => {
    const keyGenerator = createTestKeyGenerator()
    const startBlockKey = keyGenerator()
    const startSpanKey = keyGenerator()
    const precedingBlockKey = keyGenerator()
    const precedingSpanKey = keyGenerator()
    const endBlockKey = keyGenerator()
    const endSpanKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: startBlockKey}, 'children', {_key: startSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: endBlockKey}, 'children', {_key: endSpanKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(precedingBlockKey, precedingSpanKey, 'foo'),
      block(startBlockKey, startSpanKey, 'bar'),
      block(endBlockKey, endSpanKey, 'baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [{id: 'a', type: 'range', render, range}],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [{_key: precedingBlockKey}]},
    ])

    expect(on.mock.calls).toEqual([])
    expect(decoratedRangeIds(actor)).toEqual(['a'])
  })

  test('Scenario: mapping a change of selection, block and text operations builds no index maps', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const range = {
      anchor: {path: fooSpanPath, offset: 0},
      focus: {path: fooSpanPath, offset: 2},
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
    ])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
    })
    vi.mocked(buildIndexMaps).mockClear()

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set.selection', properties: null, newProperties: range},
      {
        type: 'insert',
        path: [{_key: fooBlockKey}],
        position: 'after',
        node: block(barBlockKey, barSpanKey, 'bar'),
      },
      {type: 'insert.text', path: fooSpanPath, offset: 0, text: 'x'},
    ])

    expect(vi.mocked(buildIndexMaps).mock.calls).toEqual([])
    expect(
      actor
        .getSnapshot()
        .context.editorEngine.decoratedRanges.map((decoratedRange) => ({
          anchor: decoratedRange.anchor,
          focus: decoratedRange.focus,
        })),
    ).toEqual([
      {
        anchor: {path: fooSpanPath, offset: 1},
        focus: {path: fooSpanPath, offset: 3},
      },
    ])
  })

  test('Scenario: setting the style of the block holding a range delivers no mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: blockKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([])
  })

  test("Scenario: setting the style of a cross-block range's first block delivers no mapping", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: fooBlockKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([])
  })

  test("Scenario: setting the style of a block between a cross-block range's ends delivers a mapping with `contentTouched: true`", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: bazBlockKey}, 'children', {_key: bazSpanKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
      block(bazBlockKey, bazSpanKey, 'baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: barBlockKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: setting the `children` of the block holding a range delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: setting the `rows` of a table holding a range delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const cellSpanPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
      {_key: blockKey},
      'children',
      {_key: spanKey},
    ]
    const range = {
      anchor: {path: cellSpanPath, offset: 0},
      focus: {path: cellSpanPath, offset: 2},
    }
    const row = {
      _type: 'row',
      _key: rowKey,
      cells: [
        {
          _type: 'cell',
          _key: cellKey,
          content: [block(blockKey, spanKey, 'foo')],
        },
      ],
    }
    const editorEngine = createBareEngine(
      [{_type: 'table', _key: tableKey, rows: [row]}],
      {
        schema: createNodeTraversalTestbed().schema,
        containers: tableContainers,
      },
    )
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'set',
        path: [{_key: tableKey}, 'rows'],
        value: [row],
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: unsetting an annotation in the block holding a range delivers no mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const markDefKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: [markDefKey]},
        ],
        markDefs: [{_type: 'link', _key: markDefKey, href: 'https://foo'}],
        style: 'normal',
      },
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [{_key: blockKey}, 'markDefs', {_key: markDefKey}]},
    ])

    expect(on.mock.calls).toEqual([])
  })

  test('Scenario: setting the marks of a span inside a range delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [...spanPath, 'marks'], value: ['strong']},
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: a change before a collapsed decoration does not transform it to decide `contentTouched`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const caret = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range: caret},
      ],
    })
    vi.mocked(transformRange).mockClear()

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'insert.text', path: spanPath, offset: 0, text: 'x'},
      {type: 'insert.text', path: spanPath, offset: 0, text: 'y'},
    ])

    expect(vi.mocked(transformRange).mock.calls).toEqual([])
    expect(
      actor
        .getSnapshot()
        .context.editorEngine.decoratedRanges.map((decoratedRange) => ({
          anchor: decoratedRange.anchor,
          focus: decoratedRange.focus,
        })),
    ).toEqual([
      {
        anchor: {path: spanPath, offset: 4},
        focus: {path: spanPath, offset: 4},
      },
    ])
  })

  test('Scenario: a selection-only change does not transform a decoration to decide `contentTouched`', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })
    vi.mocked(transformRange).mockClear()

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'set.selection', properties: null, newProperties: range},
    ])

    expect(vi.mocked(transformRange).mock.calls).toEqual([])
    expect(on.mock.calls).toEqual([])
  })

  test('Scenario: a field change that cannot move a point does not transform a decoration to decide `contentTouched`', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const barSpanPath = [{_key: barBlockKey}, 'children', {_key: barSpanKey}]
    const range = {
      anchor: {path: barSpanPath, offset: 0},
      focus: {path: barSpanPath, offset: 2},
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })
    vi.mocked(transformRange).mockClear()

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: fooBlockKey}, 'style'], value: 'h1'},
      {type: 'set', path: [{_key: fooBlockKey}, 'style'], value: 'h2'},
    ])

    expect(vi.mocked(transformRange).mock.calls).toEqual([])
    expect(on.mock.calls).toEqual([])
  })

  test('Scenario: a remote root block move that carries the anchor past the focus retires the decoration', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
      block(bazBlockKey, bazSpanKey, 'baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [{_key: fooBlockKey}]},
      {
        type: 'insert',
        path: [{_key: bazBlockKey}],
        position: 'after',
        node: block(fooBlockKey, fooSpanKey, 'foo'),
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: null,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
    expect(decoratedRangeIds(actor)).toEqual([])
  })

  test('Scenario: a remote root block move that carries the anchor past the focus retires the decoration when the change also sets a field `interpretChange` does not recognize', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine([
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
      block(bazBlockKey, bazSpanKey, 'baz'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [{_key: fooBlockKey}]},
      {
        type: 'insert',
        path: [{_key: bazBlockKey}],
        position: 'after',
        node: block(fooBlockKey, fooSpanKey, 'foo'),
      },
      {type: 'set', path: [{_key: barBlockKey}, 'extra'], value: 'x'},
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: null,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
    expect(decoratedRangeIds(actor)).toEqual([])
  })

  test('Scenario: a remote block move inside a table cell that carries the anchor past the focus retires the decoration and reassigns `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const contentPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
    ]
    const range = {
      anchor: {
        path: [
          ...contentPath,
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          ...contentPath,
          {_key: barBlockKey},
          'children',
          {_key: barSpanKey},
        ],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine(
      [
        table(tableKey, rowKey, [
          {
            _type: 'cell',
            _key: cellKey,
            content: [
              block(fooBlockKey, fooSpanKey, 'foo'),
              block(barBlockKey, barSpanKey, 'bar'),
              block(bazBlockKey, bazSpanKey, 'baz'),
            ],
          },
        ]),
      ],
      {
        schema: createNodeTraversalTestbed().schema,
        containers: tableContainers,
      },
    )
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [...contentPath, {_key: fooBlockKey}]},
      {
        type: 'insert',
        path: [...contentPath, {_key: bazBlockKey}],
        position: 'after',
        node: block(fooBlockKey, fooSpanKey, 'foo'),
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: null,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
    expect(decoratedRangeIds(actor)).toEqual([])
    expect(actor.getSnapshot().context.decorate.fn).not.toBe(
      decorateAfterUpdate,
    )
  })

  test('Scenario: a remote block move inside a table cell between the edges of a decoration keeps it and reassigns `decorate.fn`', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const contentPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
    ]
    const range = {
      anchor: {
        path: [
          ...contentPath,
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          ...contentPath,
          {_key: barBlockKey},
          'children',
          {_key: barSpanKey},
        ],
        offset: 2,
      },
    }
    const editorEngine = createBareEngine(
      [
        table(tableKey, rowKey, [
          {
            _type: 'cell',
            _key: cellKey,
            content: [
              block(fooBlockKey, fooSpanKey, 'foo'),
              block(barBlockKey, barSpanKey, 'bar'),
              block(bazBlockKey, bazSpanKey, 'baz'),
            ],
          },
        ]),
      ],
      {
        schema: createNodeTraversalTestbed().schema,
        containers: tableContainers,
      },
    )
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [...contentPath, {_key: bazBlockKey}]},
      {
        type: 'insert',
        path: [...contentPath, {_key: fooBlockKey}],
        position: 'after',
        node: block(bazBlockKey, bazSpanKey, 'baz'),
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
    expect(decoratedRangeIds(actor)).toEqual(['a'])
    expect(actor.getSnapshot().context.decorate.fn).not.toBe(
      decorateAfterUpdate,
    )
  })

  test('Scenario: unsetting a block from one table cell and inserting a block with its key into another is not a move', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const firstCellKey = keyGenerator()
    const secondCellKey = keyGenerator()
    const sharedBlockKey = keyGenerator()
    const sharedSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const fooSpanPath = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const firstContentPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: firstCellKey},
      'content',
    ]
    const secondContentPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: secondCellKey},
      'content',
    ]
    const editorEngine = createBareEngine(
      [
        block(fooBlockKey, fooSpanKey, 'foo'),
        table(tableKey, rowKey, [
          {
            _type: 'cell',
            _key: firstCellKey,
            content: [
              block(sharedBlockKey, sharedSpanKey, 'foo'),
              block(barBlockKey, barSpanKey, 'bar'),
            ],
          },
          {
            _type: 'cell',
            _key: secondCellKey,
            content: [block(bazBlockKey, bazSpanKey, 'baz')],
          },
        ]),
      ],
      {
        schema: createNodeTraversalTestbed().schema,
        containers: tableContainers,
      },
    )
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {
          component: () => null as never,
          selection: {
            anchor: {path: fooSpanPath, offset: 0},
            focus: {path: fooSpanPath, offset: 2},
          },
        },
      ],
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [...firstContentPath, {_key: sharedBlockKey}]},
      {
        type: 'insert',
        path: [...secondContentPath, {_key: bazBlockKey}],
        position: 'after',
        node: block(sharedBlockKey, sharedSpanKey, 'qux'),
      },
    ])

    expect(actor.getSnapshot().context.decorate.fn).toBe(decorateAfterUpdate)
  })

  test('Scenario: a root block whose key spells out a nested path is not a move into that path', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const cellBlockKey = keyGenerator()
    const cellSpanKey = keyGenerator()
    const insertedKey = keyGenerator()
    const insertedSpanKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const craftedSpanKey = keyGenerator()
    const craftedBlockKey = `${tableKey}"].rows[_key=="${rowKey}"].cells[_key=="${cellKey}"].content[_key=="${insertedKey}`
    const fooSpanPath = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const cellContentPath = [
      {_key: tableKey},
      'rows',
      {_key: rowKey},
      'cells',
      {_key: cellKey},
      'content',
    ]
    const editorEngine = createBareEngine(
      [
        block(fooBlockKey, fooSpanKey, 'foo'),
        block(craftedBlockKey, craftedSpanKey, 'bar'),
        table(tableKey, rowKey, [
          {
            _type: 'cell',
            _key: cellKey,
            content: [block(cellBlockKey, cellSpanKey, 'baz')],
          },
        ]),
      ],
      {
        schema: createNodeTraversalTestbed().schema,
        containers: tableContainers,
      },
    )
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {
          component: () => null as never,
          selection: {
            anchor: {path: fooSpanPath, offset: 0},
            focus: {path: fooSpanPath, offset: 2},
          },
        },
      ],
    })
    const decorateAfterUpdate = actor.getSnapshot().context.decorate.fn

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'unset', path: [{_key: craftedBlockKey}]},
      {
        type: 'insert',
        path: [...cellContentPath, {_key: cellBlockKey}],
        position: 'after',
        node: block(insertedKey, insertedSpanKey, 'qux'),
      },
    ])

    expect(actor.getSnapshot().context.decorate.fn).toBe(decorateAfterUpdate)
  })

  test('Scenario: setting the style of the block holding a range with numeric edges delivers no mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const range = {
      anchor: {path: [0, 'children', 0], offset: 1},
      focus: {path: [0, 'children', 0], offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: blockKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([])
  })

  test('Scenario: setting the style of the block holding a range with mixed keyed and numeric edges delivers no mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const range = {
      anchor: {path: [0, 'children', {_key: spanKey}], offset: 1},
      focus: {path: [-1, 'children', 0], offset: 2},
    }
    const editorEngine = createBareEngine([block(blockKey, spanKey, 'foo')])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {type: 'set', path: [{_key: blockKey}, 'style'], value: 'h1'},
    ])

    expect(on.mock.calls).toEqual([])
  })

  test('Scenario: setting the `rows` of a table holding a range with numeric edges delivers a mapping with `contentTouched: true`', () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const rowKey = keyGenerator()
    const cellKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const cellSpanPath = [0, 'rows', 0, 'cells', 0, 'content', 0, 'children', 0]
    const range = {
      anchor: {path: cellSpanPath, offset: 0},
      focus: {path: cellSpanPath, offset: 2},
    }
    const cells = [
      {
        _type: 'cell',
        _key: cellKey,
        content: [block(blockKey, spanKey, 'foo')],
      },
    ]
    const editorEngine = createBareEngine([table(tableKey, rowKey, cells)], {
      schema: createNodeTraversalTestbed().schema,
      containers: tableContainers,
    })
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {id: 'a', type: 'range', render: () => null as never, range},
      ],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'set',
        path: [{_key: tableKey}, 'rows'],
        value: [{_type: 'row', _key: rowKey, cells}],
      },
    ])

    expect(on.mock.calls).toEqual([
      [
        [
          {
            id: 'a',
            previousRange: range,
            newRange: range,
            contentTouched: true,
            origin: 'remote',
          },
        ],
      ],
    ])
  })

  test('Scenario: a prop source registered after `ready` (mounted after another source) still initializes', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    actor.send({
      type: 'source updated',
      sourceKey: 'late-prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: selectionA},
      ],
    })

    expect(
      actor
        .getSnapshot()
        .context.editorEngine.decoratedRanges.map((decoratedRange) => ({
          anchor: decoratedRange.anchor,
          focus: decoratedRange.focus,
        })),
    ).toEqual([selectionA])
  })

  test('Scenario: prop sources flatten before registered sources regardless of arrival order', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    // Arrival order: registration first, prop second - the opposite of the
    // promised render order.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [
        {
          id: 'a',
          type: 'range',
          render: () => null as never,
          range: selectionA,
        },
      ],
    })
    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [
        {component: () => null as never, selection: selectionA},
      ],
    })

    expect(decoratedRangeIds(actor)).toEqual([undefined, 'a'])
  })

  test('Scenario: mutating a range object after registering it does not corrupt tracking', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const anchorSegment = {_key: blockKey}
    const spanPath = [anchorSegment, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    range.anchor.offset = 999
    range.focus.offset = 999
    // The segment mutation reaches tracking through a shallow `[...path]`
    // copy, which still shares segment objects; the splice and slot write
    // only reach it through a fully aliased array.
    anchorSegment._key = 'segment-mutated'
    range.anchor.path.splice(0)
    range.focus.path[0] = {_key: 'mutated'}

    // A path built fresh from the same keys, not `spanPath`: a shallow
    // clone shares `range`'s path arrays or their segment objects with
    // tracking, so asserting against `spanPath` itself would compare the
    // mutated path to itself and pass regardless of the leak.
    const trackedPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    const [decoratedRange] =
      actor.getSnapshot().context.editorEngine.decoratedRanges

    expect({
      anchor: decoratedRange?.anchor,
      focus: decoratedRange?.focus,
    }).toEqual({
      anchor: {path: trackedPath, offset: 0},
      focus: {path: trackedPath, offset: 3},
    })
  })

  test('Scenario: update() reconciles a decoration whose range object was mutated in place after registering, not skipped as unchanged', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 3},
      },
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    registration.range.focus.offset = 6
    registration.range.anchor.path[0] = {_key: 'mutated'}

    // Resupplying the exact same (mutated) object reference: a config
    // mirror that aliases the consumer's own object would see it as
    // `previousConfig.range === incoming.range` and skip the
    // reconciliation this mutation is meant to trigger.
    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
    })

    const mutatedPath = [{_key: 'mutated'}, 'children', {_key: spanKey}]

    const [decoratedRange] =
      actor.getSnapshot().context.editorEngine.decoratedRanges

    expect({
      anchor: decoratedRange?.anchor,
      focus: decoratedRange?.focus,
    }).toEqual({
      anchor: {path: mutatedPath, offset: 0},
      focus: {path: mutatedPath, offset: 6},
    })
  })

  test("Scenario: mutating a delivered mapping's range does not corrupt subsequent tracking", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {
      id: 'a',
      type: 'range',
      render,
      range: selectionA,
    }

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'behavior event'}, [
      {type: 'insert.text', path: spanPath, offset: 0, text: 'XY'},
    ])

    // A path built fresh from the same keys, not `spanPath`: the
    // mutations below target the delivered mapping's own path array,
    // which the buggy shallow clone aliases straight through to
    // `spanPath`. Asserting against `spanPath` itself would make a
    // corrupted actual and a correspondingly corrupted expectation
    // agree, masking the bug instead of catching it.
    const trackedPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const movedSelectionA = {
      anchor: {path: trackedPath, offset: 2},
      focus: {path: trackedPath, offset: 5},
    }

    const firstMapping = on.mock.calls[0]?.[0]?.[0]
    firstMapping.previousRange.anchor.offset = 999
    firstMapping.newRange.anchor.offset = 999
    firstMapping.previousRange.anchor.path.splice(0)
    firstMapping.newRange.anchor.path[0] = {_key: 'mutated'}

    applyChange(editorEngine, {type: 'behavior event'}, [
      {
        type: 'insert.text',
        path: trackedPath,
        offset: 0,
        text: 'Z',
      },
    ])

    const secondMovedSelectionA = {
      anchor: {path: trackedPath, offset: 3},
      focus: {path: trackedPath, offset: 6},
    }

    expect(on).toHaveBeenCalledTimes(2)
    expect(on).toHaveBeenNthCalledWith(2, [
      {
        id: 'a',
        previousRange: movedSelectionA,
        newRange: secondMovedSelectionA,
        contentTouched: false,
        origin: 'local',
      },
    ])
  })

  test('Scenario: a remote `insert.text` before a registered decoration moves it and delivers a remote mapping', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const range = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const on = vi.fn()
    const render = () => null as never
    const registration: Decoration = {id: 'a', type: 'range', render, range}

    actor.send({
      type: 'source updated',
      sourceKey: 'registered',
      kind: 'registered',
      rangeDecorations: [registration],
      on,
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedRange = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    expect(on).toHaveBeenCalledTimes(1)
    expect(on).toHaveBeenCalledWith([
      {
        id: 'a',
        previousRange: range,
        newRange: movedRange,
        contentTouched: false,
        origin: 'remote',
      },
    ])
    expect(decoratedRangeIds(actor)).toEqual(['a'])
  })

  test("Scenario: a remote `insert.text` before the legacy prop's decoration moves it and calls `onMoved` with a remote origin", () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const selectionA = {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    }
    const editorEngine = createBareEngine([
      block(blockKey, spanKey, 'abcdefghij'),
    ])
    const actor = startReadyActor(editorEngine)

    const onMoved = vi.fn()
    const component = () => null as never
    const rangeDecoration = {component, selection: selectionA, onMoved}
    actor.send({
      type: 'source updated',
      sourceKey: 'prop',
      kind: 'prop',
      rangeDecorations: [rangeDecoration],
    })

    applyChange(editorEngine, {type: 'remote patches'}, [
      {
        type: 'insert.text',
        path: spanPath,
        offset: 0,
        text: 'XY',
      },
    ])

    const movedSelectionA = {
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 5},
    }

    expect(onMoved.mock.calls).toEqual([
      [
        {
          newSelection: movedSelectionA,
          rangeDecoration,
          origin: 'remote',
        },
      ],
    ])
    expect(
      actor
        .getSnapshot()
        .context.editorEngine.decoratedRanges.map((decoratedRange) => ({
          anchor: decoratedRange.anchor,
          focus: decoratedRange.focus,
        })),
    ).toEqual([movedSelectionA])
  })
})

/**
 * A bare engine with only the fields `apply` and the machine read. Edits go
 * through `withChange`, so the machine receives committed changes through
 * `subscribeToChanges` like it does in the editor.
 *
 * Keep in sync with `createBareEngine` in `src/engine/core/change.test.ts`.
 */
function createBareEngine(
  value: Array<PortableTextBlock>,
  {
    schema = compileSchema(defineSchema({})),
    containers = [],
  }: {
    schema?: EditorSchema
    containers?: ReadonlyArray<Container>
  } = {},
): PortableTextEditorEngine {
  const editorEngine = createEditor() as PortableTextEditorEngine

  editorEngine.containers = resolveContainersRich(schema, containers)
  editorEngine.blockIndexMap = new BlockIndexMap()
  editorEngine.verifiedUniqueChildGroups = new Set()
  editorEngine.decoratedRanges = []
  editorEngine.isPatching = true
  editorEngine.snapshot = {
    blockIndexMap: editorEngine.blockIndexMap,
    context: {
      containers: resolveContainers(schema, containers),
      converters: [],
      keyGenerator: createTestKeyGenerator('generated-'),
      readOnly: false,
      schema,
      selection: null,
      value,
    },
    decoratorState: {},
  } as unknown as PortableTextEditorEngine['snapshot']

  return editorEngine
}

function startReadyActor(editorEngine: PortableTextEditorEngine) {
  const actor = createActor(rangeDecorationsMachine, {
    input: {schema: {} as EditorSchema, editorEngine},
  })
  actor.start()
  actor.send({type: 'ready'})
  return actor
}

function applyChange(
  editorEngine: PortableTextEditorEngine,
  cause: ChangeCause,
  operations: Array<EngineOperation>,
) {
  withChange(editorEngine, cause, () => {
    for (const operation of operations) {
      editorEngine.apply(operation)
    }
  })
}

function decoratedRangeIds(actor: ReturnType<typeof startReadyActor>) {
  return actor
    .getSnapshot()
    .context.editorEngine.decoratedRanges.map(
      (decoratedRange) => (decoratedRange.rangeDecoration as {id?: string}).id,
    )
}

function block(
  blockKey: string,
  spanKey: string,
  text: string,
): PortableTextBlock {
  return {
    _type: 'block',
    _key: blockKey,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}

function table(
  tableKey: string,
  rowKey: string,
  cells: Array<{
    _type: string
    _key: string
    content: Array<PortableTextBlock>
  }>,
): PortableTextBlock {
  return {
    _type: 'table',
    _key: tableKey,
    rows: [{_type: 'row', _key: rowKey, cells}],
  }
}
