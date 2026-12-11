import {isSpan, type PortableTextSpan} from '@portabletext/schema'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {TextDirection} from '../engine/types/types'
import {getNode} from './get-node'
import {getNodes} from './get-nodes'
import type {TraversalSnapshot} from './traversal-snapshot'
import {childEntries, walkPath} from './walk-path'

/**
 * Get the span nearest to a path in document order, outside the subtree at
 * that path: the last span before it when `direction` is `'backward'`, the
 * first span after it when `direction` is `'forward'`. The direction is
 * document order (array order), not writing direction, so `'forward'`
 * returns the following span in right-to-left text too.
 *
 * The result is never the node at the path, nor one of its descendants, so
 * it still names a span once that node is removed. Returns `undefined` when
 * no span lies that way, and when the path names no node. A path that ends
 * in data, such as an annotation in a text block's `markDefs`, looks out
 * from the node that owns the data.
 *
 * @example
 * ```ts
 * import {getNearestSpan, type TraversalSnapshot} from '@portabletext/traversal'
 *
 * declare const snapshot: TraversalSnapshot
 *
 * getNearestSpan(snapshot, [{_key: 'i1'}], {direction: 'backward'})
 * // {node: {_type: 'span', _key: 's1', ...}, path: [{_key: 'b1'}, 'children', {_key: 's1'}]}
 * ```
 *
 * @public
 */
export function getNearestSpan(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {direction: TextDirection},
): {node: PortableTextSpan; path: Path} | undefined {
  const {direction} = options

  const walk = walkPath(snapshot, path)

  // `getNode` decides whether the path names a node: it rejects entries
  // that aren't objects, and a path into a node's data, such as an
  // annotation, names the node that owns it. Either way the chain to walk
  // outward from is `walk.nodes`: the anchor last, its ancestors before it.
  if (walk.status !== 'found' || !getNode(snapshot, path)) {
    return undefined
  }

  // The ancestors of the anchor enclose it rather than sit before or after
  // it, and are never spans anyway (spans are leaves), so every candidate
  // lives in a sibling's subtree at some ancestor level.
  for (let level = walk.nodes.length - 1; level >= 0; level--) {
    const node = walk.nodes[level]!
    const siblings = childEntries(
      snapshot.context.value,
      level > 0 ? walk.nodes[level - 1] : undefined,
    )
    // `childEntries` leaves out the array's non-object entries, which the
    // walk's own index counts.
    const index =
      siblings.length === node.siblings.length
        ? node.index
        : siblings.findIndex((entry) => entry.node === node.node)

    if (index === -1) {
      continue
    }

    const candidates =
      direction === 'forward'
        ? siblings.slice(index + 1)
        : siblings.slice(0, index).reverse()

    for (const sibling of candidates) {
      const span = edgeSpanIn(snapshot, sibling, direction)

      if (span) {
        return span
      }
    }
  }

  return undefined
}

/**
 * The span closest to the `direction` edge of the subtree at `entry`, the
 * entry itself included. Spans are leaves, so an entry that is a span holds
 * no span of its own to outrank it, and the two cases never compete.
 * Bounded by the subtree's size.
 */
function edgeSpanIn(
  snapshot: TraversalSnapshot,
  entry: {node: Node; path: Path},
  direction: TextDirection,
): {node: PortableTextSpan; path: Path} | undefined {
  if (isSpan({schema: snapshot.context.schema}, entry.node)) {
    return {node: entry.node, path: entry.path}
  }

  // A backward traversal visits later subtrees entirely before earlier ones,
  // so its first span is the subtree's document-order-last one.
  for (const descendant of getNodes(snapshot, {
    at: entry.path,
    match: (node) => isSpan({schema: snapshot.context.schema}, node),
    direction,
  })) {
    return descendant as {node: PortableTextSpan; path: Path}
  }

  return undefined
}
