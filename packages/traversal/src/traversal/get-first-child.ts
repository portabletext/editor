// Keep in sync with `packages/editor/src/traversal/get-first-child.ts`.
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {getChildren} from './get-children'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Get the first child of a node at a given path.
 *
 * @public
 */
export function getFirstChild(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: Node; path: Path} | undefined {
  return getChildren(snapshot, path).at(0)
}
