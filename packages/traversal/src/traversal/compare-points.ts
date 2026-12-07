// Keep in sync with `packages/editor/src/traversal/compare-points.ts`.
import type {Path} from '../engine/interfaces/path'
import type {EditorSelectionPoint} from '../types/editor'
import {isNonArrayObject} from '../utils/is-non-array-object'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkPath} from './walk-path'

/**
 * Returns:
 *
 * - `-1` if `pointA` is before `pointB`
 * - `0` if `pointA` and `pointB` are equal
 * - `1` if `pointA` is after `pointB`
 * - `undefined` if either point names no node.
 *
 * Compares the two points by document order, resolved at any depth. Node
 * segments can be keys or indexes, and a key and an index naming the same
 * node are the same position. A negative index counts once from the end,
 * and an index outside the array names no node. A path that ends in data,
 * such as an annotation in a text block's `markDefs`, means the node that
 * owns the data. When both points name the same node, compares offsets.
 *
 * @public
 */
export function comparePoints(
  snapshot: TraversalSnapshot,
  pointA: EditorSelectionPoint,
  pointB: EditorSelectionPoint,
): -1 | 0 | 1 | undefined {
  const resolvedA = resolvePoint(snapshot, pointA)
  const resolvedB = resolvePoint(snapshot, pointB)

  if (resolvedA === undefined || resolvedB === undefined) {
    return undefined
  }

  return compareResolvedPoints(resolvedA, resolvedB)
}

/**
 * A point whose path has been resolved to a node position.
 */
export type ResolvedPoint = {position: Array<number>; offset: number}

/**
 * `point` with its path resolved to a node position, or `undefined` when
 * the path names no node.
 */
export function resolvePoint(
  snapshot: TraversalSnapshot,
  point: EditorSelectionPoint,
): ResolvedPoint | undefined {
  const position = nodePosition(snapshot, point.path)

  return position === undefined ? undefined : {position, offset: point.offset}
}

/**
 * Orders two resolved points by node position, then by offset.
 */
export function compareResolvedPoints(
  pointA: ResolvedPoint,
  pointB: ResolvedPoint,
): -1 | 0 | 1 {
  const positionComparison = comparePositions(pointA.position, pointB.position)

  if (positionComparison !== 0) {
    return positionComparison
  }

  if (pointA.offset < pointB.offset) {
    return -1
  }

  if (pointA.offset > pointB.offset) {
    return 1
  }

  return 0
}

/**
 * The index of every node `path` walks through, root first, or `undefined`
 * when its node segments name no node.
 *
 * A path that ends in data (a field name, an annotation in `markDefs`, an
 * entry in a span's `marks`) means the node that owns the data, whether or
 * not the data exists.
 */
function nodePosition(
  snapshot: TraversalSnapshot,
  path: Path,
): Array<number> | undefined {
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return undefined
  }

  const owner = walk.nodes.at(-1)

  if (!owner || !isNonArrayObject(owner.node)) {
    return undefined
  }

  return walk.nodes.map((walked) => walked.index)
}

/**
 * Orders two node positions in document order. An ancestor and its
 * descendant compare as equal, because a point in a node and a point in
 * one of its descendants sit at the same place in the text.
 */
export function comparePositions(
  positionA: Array<number>,
  positionB: Array<number>,
): -1 | 0 | 1 {
  const sharedLength = Math.min(positionA.length, positionB.length)

  for (let depth = 0; depth < sharedLength; depth++) {
    const indexA = positionA[depth]!
    const indexB = positionB[depth]!

    if (indexA < indexB) {
      return -1
    }

    if (indexA > indexB) {
      return 1
    }
  }

  return 0
}
