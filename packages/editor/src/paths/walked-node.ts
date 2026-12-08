import type {PathWalk, WalkedNode} from '@portabletext/traversal'
import type {Path} from '../engine/interfaces/path'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'

/**
 * The node a walk ends at, when the path addresses a node: every node
 * segment was walked, and only field names follow the last one.
 */
export function walkedNode<TParent>(
  walk: PathWalk<TParent>,
): WalkedNode<TParent> | undefined {
  if (walk.status !== 'found' || hasNodeSegmentFrom(walk.rest, 0)) {
    return undefined
  }
  return walk.nodes.at(-1)
}

/**
 * Whether `path` holds a node segment from `index` on.
 */
export function hasNodeSegmentFrom(path: Path, index: number): boolean {
  for (let segmentIndex = index; segmentIndex < path.length; segmentIndex++) {
    const segment = path[segmentIndex]
    if (isKeyedSegment(segment) || typeof segment === 'number') {
      return true
    }
  }
  return false
}
