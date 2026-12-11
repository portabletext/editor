// Keep in sync with `packages/editor/src/traversal/get-container.ts`.
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {isEditableContainer} from '../schema/is-editable-container'
import {getNode} from './get-node'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Get the registered editable container at a given path.
 *
 * @public
 */
export function getContainer(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: Node; path: Path} | undefined {
  if (snapshot.context.containers.size === 0) {
    return undefined
  }

  const entry = getNode(snapshot, path)

  if (!entry) {
    return undefined
  }

  if (!isEditableContainer(snapshot, entry.path)) {
    return undefined
  }

  return {node: entry.node, path: entry.path}
}
