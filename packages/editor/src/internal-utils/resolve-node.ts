import {
  walkPath,
  type TraversalSnapshot,
  type WalkedNode,
} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {hasNodeSegmentFrom} from '../paths/walked-node'
import {isNonArrayObject} from '../utils/is-non-array-object'

/**
 * Result of walking a path against a snapshot.
 *
 * `unreachable` is the one outcome that means "structurally impossible
 * by design": the path digs past a field into a keyed/indexed segment
 * that no structural walk reaches (e.g. an annotation in `markDefs`, or
 * the content of a container that is not registered). `owner` is the
 * node whose data the path digs into, or `undefined` when the tail
 * starts with the node's structural child field (e.g. a range segment
 * after `children`), which names no data. Every other
 * negative outcome is `missing`; on those branches a caller bug and a
 * benign race (the node removed by a concurrent edit) produce the
 * same state, so they cannot be told apart.
 */
type ResolveNodeResult =
  | {status: 'found'; entry: {node: Node; path: Path}}
  | {status: 'missing'}
  | {status: 'unreachable'; owner: {node: Node; path: Path} | undefined}

export function resolveNode(
  snapshot: TraversalSnapshot,
  path: Path,
): ResolveNodeResult {
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return {status: 'missing'}
  }

  const node = walk.nodes.at(-1)

  if (!node || !isNonArrayObject(node.node)) {
    return {status: 'missing'}
  }

  const entry = {node: node.node, path: node.path}

  if (hasNodeSegmentFrom(walk.rest, 0)) {
    return {
      status: 'unreachable',
      owner: walk.rest[0] === structuralFieldName(node) ? undefined : entry,
    }
  }

  return {status: 'found', entry}
}

/**
 * The node's structural child field, named by its kind or registration even
 * when the field holds no array.
 */
function structuralFieldName(node: WalkedNode): string | undefined {
  if (node.children) {
    return node.children.fieldName
  }

  return node.kind === 'text block' ? 'children' : undefined
}
