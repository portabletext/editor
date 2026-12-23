// Keep in sync with `packages/editor/src/traversal/get-children.ts`.
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {getNode} from './get-node'
import type {TraversalSnapshot} from './traversal-snapshot'
import {childEntries, walkedNode, walkPath} from './walk-path'
export {getNodeChildren} from './get-node-children'

/**
 * Get the children of a node at a given path.
 * At the root (`[]`), an unset value returns an empty array.
 *
 * @public
 */
export function getChildren(
  snapshot: TraversalSnapshot,
  path: Path,
): Array<{node: Node; path: Path}> {
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return []
  }

  // A path into the node's data, such as an annotation, names the node.
  const node =
    walkedNode(walk) ??
    (getNode(snapshot, path) ? walk.nodes.at(-1) : undefined)

  if (walk.nodes.length > 0 && !node) {
    return []
  }

  return childEntries(snapshot.context.value, node)
}
