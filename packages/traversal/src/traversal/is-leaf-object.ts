// Keep in sync with `packages/editor/src/traversal/is-leaf-object.ts`.
import type {Path} from '../engine/interfaces/path'
import {isEditableContainer} from '../schema/is-editable-container'
import {getNode} from './get-node'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkedNode, walkPath} from './walk-path'

/**
 * Check whether the node at `path` is an object that is not a registered container.
 * A text block at a block position and a span inside such a text block are not objects.
 * Anything else with a `_type` is, including a span at a block position and a text block inside another text block's `children`.
 *
 * A path that ends in data, such as an annotation in `markDefs`, is judged as the node that owns the data.
 * A path that names no node is not a leaf object.
 *
 * @public
 */
export function isLeafObject(snapshot: TraversalSnapshot, path: Path): boolean {
  const entry = getNode(snapshot, path)

  if (!entry) {
    return false
  }

  return (
    walkedNode(walkPath(snapshot, entry.path))?.kind === 'object' &&
    !isEditableContainer(snapshot, entry.path)
  )
}
