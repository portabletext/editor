// Keep in sync with `packages/editor/src/traversal/traversal-snapshot.ts`.
import type {EditorSchema} from '../editor/editor-schema'
import type {Node} from '../engine/interfaces/node'
import type {Containers} from '../schema/resolve-containers'

/**
 * Snapshot-shaped input for traversal utilities.
 *
 * `context.value` is required. Pass `undefined` for an unset field.
 * Traversal finds no blocks and leaves the value unset.
 *
 * @public
 */
export type TraversalSnapshot = {
  context: {
    schema: EditorSchema
    containers: Containers
    value: Array<Node> | undefined
  }
  indexMap?: ReadonlyMap<string, number>
}
