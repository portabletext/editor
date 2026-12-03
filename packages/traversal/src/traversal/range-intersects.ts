// Keep in sync with `packages/editor/src/traversal/range-intersects.ts`.
import {isPoint} from '../engine/point/is-point'
import type {EditorSelection, EditorSelectionPoint} from '../types/editor'
import type {Path} from '../types/paths'
import {
  compareResolvedPoints,
  comparePositions,
  resolvePoint,
  type ResolvedPoint,
} from './compare-points'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Returns true if `range` and the supplied `target` intersect. The target
 * may be a `Path`, an `EditorSelectionPoint`, or another
 * `EditorSelection`.
 *
 * For a `Path` or `EditorSelectionPoint` target, "intersect" means the
 * target lies at or between `range`'s start and end edges (inclusive).
 *
 * For an `EditorSelection` target, "intersect" means either endpoint of
 * `target` lies inside `range`, or `range` strictly encloses `target`.
 *
 * Pass `snapshot.context.selection` as `range` to ask the question against
 * the editor's current selection.
 *
 * A path that ends in data, such as an annotation in a text block's
 * `markDefs`, means the node that owns the data.
 *
 * Returns `false` when either `range` or `target` is `null`, or when any
 * of their paths names no node.
 *
 * @public
 */
export function rangeIntersects(
  snapshot: TraversalSnapshot,
  range: EditorSelection,
  target: Path | EditorSelectionPoint | EditorSelection,
): boolean {
  if (!range || target === null) {
    return false
  }

  const rangeEdges = orderedEdges(snapshot, range)

  if (!rangeEdges) {
    return false
  }

  const [start, end] = rangeEdges

  if (Array.isArray(target)) {
    const targetPosition = resolvePoint(snapshot, {
      path: target,
      offset: 0,
    })?.position

    if (!targetPosition) {
      return false
    }

    return (
      comparePositions(targetPosition, start.position) >= 0 &&
      comparePositions(targetPosition, end.position) <= 0
    )
  }

  if (isPoint(target)) {
    const point = resolvePoint(snapshot, target)

    return point !== undefined && pointInside(point, start, end)
  }

  const targetEdges = orderedEdges(snapshot, target)

  if (!targetEdges) {
    return false
  }

  const [targetStart, targetEnd] = targetEdges

  return (
    pointInside(targetStart, start, end) ||
    pointInside(targetEnd, start, end) ||
    (compareResolvedPoints(start, targetStart) === -1 &&
      compareResolvedPoints(end, targetEnd) === 1)
  )
}

/**
 * `range`'s edges resolved and in document order, or `undefined` when
 * either edge names no node.
 */
function orderedEdges(
  snapshot: TraversalSnapshot,
  range: NonNullable<EditorSelection>,
): [ResolvedPoint, ResolvedPoint] | undefined {
  const anchor = resolvePoint(snapshot, range.anchor)
  const focus = resolvePoint(snapshot, range.focus)

  if (!anchor || !focus) {
    return undefined
  }

  return compareResolvedPoints(anchor, focus) === 1
    ? [focus, anchor]
    : [anchor, focus]
}

function pointInside(
  point: ResolvedPoint,
  start: ResolvedPoint,
  end: ResolvedPoint,
): boolean {
  return (
    compareResolvedPoints(point, start) >= 0 &&
    compareResolvedPoints(point, end) <= 0
  )
}
