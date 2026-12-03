// Keep in sync with `packages/editor/src/traversal/get-sibling.ts`.
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {TextDirection} from '../engine/types/types'
import {getNode} from './get-node'
import type {TraversalSnapshot} from './traversal-snapshot'
import {childEntries, walkedNode, walkPath} from './walk-path'

/**
 * Get a sibling of the node at a given path.
 *
 * Without `match`, returns the immediate sibling: the next one when
 * `direction` is `'forward'`, the previous one when it is `'backward'`.
 * The direction is document order (array order), not writing direction:
 * `'forward'` returns the next sibling in right-to-left text too.
 * With `match`, returns the first sibling in `direction` that satisfies
 * the predicate.
 *
 * When `match` is a type predicate, the returned `node` narrows to that type.
 *
 * @public
 */
export function getSibling<TMatch extends Node>(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {
    direction: TextDirection
    match: (node: Node, path: Path) => node is TMatch
  },
): {node: TMatch; path: Path} | undefined
/**
 * @public
 */
export function getSibling(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {
    direction: TextDirection
    match?: (node: Node, path: Path) => boolean
  },
): {node: Node; path: Path} | undefined
export function getSibling(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {
    direction: TextDirection
    match?: (node: Node, path: Path) => boolean
  },
): {node: Node; path: Path} | undefined {
  const {direction, match} = options

  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return undefined
  }

  // A path into the node's data, such as an annotation, names the node.
  const node =
    walkedNode(walk) ??
    (getNode(snapshot, path) ? walk.nodes.at(-1) : undefined)

  if (!node) {
    return undefined
  }

  const children = childEntries(snapshot.context.value, walk.nodes.at(-2))
  const currentIndex =
    children.length === node.siblings.length
      ? node.index
      : children.findIndex((entry) => entry.node === node.node)

  if (currentIndex === -1) {
    return undefined
  }

  if (!match) {
    const siblingIndex =
      direction === 'forward' ? currentIndex + 1 : currentIndex - 1

    if (siblingIndex < 0 || siblingIndex >= children.length) {
      return undefined
    }

    return children[siblingIndex]
  }

  const candidates =
    direction === 'forward'
      ? children.slice(currentIndex + 1)
      : children.slice(0, currentIndex).reverse()

  return candidates.find((child) => match(child.node, child.path))
}
