import type {Patch} from '@portabletext/patches'
import {
  interpretChange,
  mapPoint,
  mapRange,
  type Step,
} from '@portabletext/steps'
import type {Change} from '../engine/core/change'
import type {Path} from '../engine/interfaces/path'
import type {Range} from '../engine/interfaces/range'
import {isAfterPoint} from '../engine/point/is-after-point'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {operationToPatches} from '../internal-utils/operation-to-patches'
import {safeStringify} from '../internal-utils/safe-json'
import {getSpan} from '../traversal/get-span'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'

export function mapDecorationRangesThroughChange(
  editorEngine: PortableTextEditorEngine,
  change: Change,
): {mapRange: (range: Range) => Range | null; movesNode: boolean} {
  const base = change.entries[0]?.event.beforeValue ?? []
  const steps = interpretChange(
    {value: base, schema: editorEngine.snapshot.context.schema},
    changeToPatches(editorEngine, change),
  )
  const movedNodes = getMovedNodes(change)
  const touchedBlocks = getTouchedBlocks(base, steps, movedNodes)
  const afterValue = editorEngine.snapshot.context.value

  return {
    mapRange: (range) =>
      !rangeTouchesBlocks(range, touchedBlocks)
        ? range
        : steps === undefined
          ? keepAddressableRange(editorEngine, base, range)
          : mapDecorationRange(base, steps, range, afterValue),
    movesNode: movedNodes.count > 0,
  }
}

type MovedNodes = {
  count: number
  /**
   * The root blocks holding a moved node, or `undefined` when one of them
   * is addressed by index.
   */
  rootBlockKeys: ReadonlySet<string> | undefined
}

/**
 * A keyed node that moves keeps its key, so `interpretChange` reports no
 * step for it. The change shows the move as an `unset` and an `insert` of
 * the same key into the same array, at the root or inside a container.
 */
function getMovedNodes(change: Change): MovedNodes {
  const unsetNodes = new Set<string>()
  const movedNodes = new Set<string>()
  let rootBlockKeys: Set<string> | undefined = new Set()

  for (const entry of change.entries) {
    const operation = entry.event.operation

    if (operation.type === 'unset') {
      const nodeSegment = operation.path.at(-1)

      if (isKeyedSegment(nodeSegment)) {
        unsetNodes.add(
          nodeIdentity(operation.path.slice(0, -1), nodeSegment._key),
        )
      }
    }

    if (
      operation.type !== 'insert' ||
      typeof operation.node._key !== 'string'
    ) {
      continue
    }

    const identity = nodeIdentity(
      operation.path.slice(0, -1),
      operation.node._key,
    )

    if (!unsetNodes.has(identity) || movedNodes.has(identity)) {
      continue
    }

    movedNodes.add(identity)

    const rootSegment =
      operation.path.length === 1
        ? {_key: operation.node._key}
        : operation.path[0]

    if (isKeyedSegment(rootSegment)) {
      rootBlockKeys?.add(rootSegment._key)
    } else {
      rootBlockKeys = undefined
    }
  }

  return {count: movedNodes.size, rootBlockKeys}
}

function nodeIdentity(arrayPath: Path, key: string): string {
  return safeStringify([arrayPath, key])
}

type TouchedBlocks =
  | {
      keys: ReadonlySet<string>
      baseIndexes: ReadonlySet<number>
      baseIndexByKey: ReadonlyMap<string, number>
    }
  | 'all'

function getTouchedBlocks(
  base: Change['entries'][number]['event']['beforeValue'],
  steps: ReadonlyArray<Step> | undefined,
  movedNodes: MovedNodes,
): TouchedBlocks {
  if (steps === undefined || movedNodes.rootBlockKeys === undefined) {
    return 'all'
  }

  // A moved node can carry one end of a range past the other, so ranges
  // with an end in the block holding it go through the direction check.
  const blockKeys = new Set<string>(movedNodes.rootBlockKeys)

  for (const step of steps) {
    if (step.type === 'move.text') {
      if (
        !addBlockKey(blockKeys, step.from.path) ||
        !addBlockKey(blockKeys, step.to.path)
      ) {
        return 'all'
      }
    } else if (step.type === 'move.node') {
      if (
        !addBlockKey(blockKeys, step.from) ||
        !addBlockKey(blockKeys, step.to)
      ) {
        return 'all'
      }
    } else {
      if (!addBlockKey(blockKeys, step.path)) {
        return 'all'
      }
      if (step.type === 'set.key' && step.path.length === 1) {
        blockKeys.add(step.newKey)
      }
    }
  }

  const baseIndexByKey = new Map(
    base.map((block, index) => [block._key, index] as const),
  )
  return {
    keys: blockKeys,
    baseIndexByKey,
    baseIndexes: new Set(
      [...blockKeys].flatMap((key) => {
        const index = baseIndexByKey.get(key)
        return index === undefined ? [] : [index]
      }),
    ),
  }
}

function rangeTouchesBlocks(
  range: Range,
  touchedBlocks: TouchedBlocks,
): boolean {
  if (touchedBlocks === 'all') {
    return true
  }

  if (
    pointTouchesBlock(range.anchor, touchedBlocks.keys) ||
    pointTouchesBlock(range.focus, touchedBlocks.keys)
  ) {
    return true
  }

  const anchorIndex = pointBlockIndex(range.anchor, touchedBlocks)
  const focusIndex = pointBlockIndex(range.focus, touchedBlocks)
  if (anchorIndex === undefined || focusIndex === undefined) {
    return true
  }

  const startIndex = Math.min(anchorIndex, focusIndex)
  const endIndex = Math.max(anchorIndex, focusIndex)
  for (const index of touchedBlocks.baseIndexes) {
    if (index >= startIndex && index <= endIndex) {
      return true
    }
  }

  return false
}

function pointBlockIndex(
  point: Range['anchor'],
  touchedBlocks: Exclude<TouchedBlocks, 'all'>,
): number | undefined {
  const blockSegment = point.path[0]
  if (typeof blockSegment !== 'object' || !('_key' in blockSegment)) {
    return undefined
  }

  return touchedBlocks.baseIndexByKey.get(blockSegment._key)
}

function pointTouchesBlock(
  point: Range['anchor'],
  touchedBlockKeys: ReadonlySet<string>,
): boolean {
  const blockSegment = point.path[0]
  return (
    typeof blockSegment !== 'object' ||
    !('_key' in blockSegment) ||
    touchedBlockKeys.has(blockSegment._key)
  )
}

function addBlockKey(
  blockKeys: Set<string>,
  path: ReadonlyArray<string | number | {_key: string}>,
): boolean {
  const blockSegment = path[0]
  if (typeof blockSegment === 'object' && '_key' in blockSegment) {
    blockKeys.add(blockSegment._key)
    return true
  }

  return false
}

/**
 * A change `interpretChange` does not recognize says nothing about where
 * points went, so a range is kept only while both its points still sit in
 * a span and it runs in the same direction it did before the change. A
 * point past the end of its span's new text is clamped to that end, and a
 * range the clamping collapses is removed.
 */
function keepAddressableRange(
  editorEngine: PortableTextEditorEngine,
  base: Change['entries'][number]['event']['beforeValue'],
  range: Range,
): Range | null {
  const clampPoint = (point: Range['anchor']) => {
    const span = getSpan(editorEngine.snapshot, point.path)
    if (span === undefined) {
      return undefined
    }
    return point.offset <= span.node.text.length
      ? point
      : {...point, offset: span.node.text.length}
  }

  const anchor = clampPoint(range.anchor)
  const focus = clampPoint(range.focus)

  if (anchor === undefined || focus === undefined) {
    return null
  }

  const clampedRange =
    anchor === range.anchor && focus === range.focus ? range : {anchor, focus}

  if (!isCollapsedRange(range) && isCollapsedRange(clampedRange)) {
    return null
  }

  return isAfterPoint(range.anchor, range.focus, {value: base}) ===
    isAfterPoint(clampedRange.anchor, clampedRange.focus, {
      value: editorEngine.snapshot.context.value,
    })
    ? clampedRange
    : null
}

function mapDecorationRange(
  base: Change['entries'][number]['event']['beforeValue'],
  steps: ReadonlyArray<Step>,
  range: Range,
  afterValue: PortableTextEditorEngine['snapshot']['context']['value'],
): Range | null {
  if (isCollapsedRange(range)) {
    const point = mapPoint(steps, range.anchor)
    return point === null ? null : {anchor: point, focus: point}
  }

  const backward = isAfterPoint(range.anchor, range.focus, {value: base})
  const mappedRange = mapRange(steps, {
    anchor: range.anchor,
    focus: range.focus,
    backward,
  })

  if (
    mappedRange === null ||
    isCollapsedRange(mappedRange) ||
    isAfterPoint(mappedRange.anchor, mappedRange.focus, {value: afterValue}) !==
      backward
  ) {
    return null
  }

  return {anchor: mappedRange.anchor, focus: mappedRange.focus}
}

function changeToPatches(
  editorEngine: PortableTextEditorEngine,
  change: Change,
): Array<Patch> {
  const patches: Array<Patch> = []

  for (let index = 0; index < change.entries.length; index++) {
    const entry = change.entries[index]!

    if (entry.event.operation.type === 'set.selection') {
      continue
    }

    patches.push(
      ...operationToPatches(entry.event.operation, {
        beforeValue: entry.event.beforeValue,
        afterSnapshot: {
          context: {
            schema: editorEngine.snapshot.context.schema,
            containers: editorEngine.snapshot.context.containers,
            value:
              change.entries[index + 1]?.event.beforeValue ??
              editorEngine.snapshot.context.value,
          },
          blockIndexMap: editorEngine.snapshot.blockIndexMap,
        },
      }),
    )
  }

  return patches
}
