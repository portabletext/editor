// Keep in sync with `packages/editor/src/traversal/get-last-child.ts`.
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {getChildren} from './get-children'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Get the last child of a node at a given path.
 *
 * @public
 */
export function getLastChild(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: Node; path: Path} | undefined {
  const children = getChildren(snapshot, path)

  return children.at(-1)
}
