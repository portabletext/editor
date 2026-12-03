// Keep in sync with `packages/editor/src/schema/is-editable-container.ts`.
import type {Path} from '../engine/interfaces/path'
import {getNode} from '../traversal/get-node'
import type {TraversalSnapshot} from '../traversal/traversal-snapshot'
import {resolveContainerAt} from './resolve-container-at'

/**
 * Check if the node at the given path is a registered editable container.
 * A path that ends in data is judged as the node that owns the data, and a
 * path that names no node is not a container.
 *
 * Position-aware: {@link resolveContainerAt} descends from the editor
 * root threading the resolved parent at each step, so positionally-
 * registered containers (e.g. `cell` registered only inside
 * `table.of`) are recognized when reached through their declared
 * parent.
 */
export function isEditableContainer(
  snapshot: TraversalSnapshot,
  path: Path,
): boolean {
  if (snapshot.context.containers.size === 0) {
    return false
  }

  const entry = getNode(snapshot, path)

  if (!entry) {
    return false
  }

  // `resolveContainerAt` aborts on the first unregistered object-node
  // ancestor (chain validity falls out of the single descent), so the
  // single call below answers both "is the node here a container?" and
  // "is the ancestor chain valid?" in one walk.
  const resolved = resolveContainerAt(
    snapshot.context.containers,
    snapshot.context.value,
    entry.path,
  )
  return !!(resolved && 'field' in resolved)
}
