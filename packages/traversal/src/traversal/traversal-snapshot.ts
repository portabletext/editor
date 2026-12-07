// Keep in sync with `packages/editor/src/traversal/traversal-snapshot.ts`.
import type {EditorSchema} from '../editor/editor-schema'
import type {Node} from '../engine/interfaces/node'
import type {Containers} from '../schema/resolve-containers'

/**
 * Snapshot-shaped input for traversal utilities.
 *
 * Mirrors the shape of `EditorSnapshot`: ambient state lives under
 * `context`, the optional `indexMap` perf cache sits as a sibling.
 *
 * @public
 */
export type TraversalSnapshot = {
  context: {
    schema: EditorSchema
    containers: Containers
    value: Array<Node>
  }
  indexMap?: ReadonlyMap<string, number>
}
