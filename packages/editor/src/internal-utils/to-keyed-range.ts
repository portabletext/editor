import {getNode, type TraversalSnapshot} from '@portabletext/traversal'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import type {Range} from '../engine/interfaces/range'

export function toKeyedRange(snapshot: TraversalSnapshot, range: Range): Range {
  const anchor = toKeyedPoint(snapshot, range.anchor)
  const focus = toKeyedPoint(snapshot, range.focus)
  return anchor === range.anchor && focus === range.focus
    ? range
    : {...range, anchor, focus}
}

export function toKeyedPoint(snapshot: TraversalSnapshot, point: Point): Point {
  const path = toKeyedPath(snapshot, point.path)
  return path === point.path ? point : {...point, path}
}

/**
 * The path `getNode` returns for the node at `path`: keyed wherever a key
 * names the node. A path that names no node, or that ends in data, is kept
 * as given.
 */
export function toKeyedPath(snapshot: TraversalSnapshot, path: Path): Path {
  const entry = getNode(snapshot, path)
  return entry && entry.path.length === path.length ? entry.path : path
}
