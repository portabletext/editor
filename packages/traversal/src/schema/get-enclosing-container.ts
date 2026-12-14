import type {OfDefinition} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import type {TraversalSnapshot} from '../traversal/traversal-snapshot'
import {descendToParent} from './descend-to-parent'

/**
 * Get the registered container a path sits inside, with the `of` of the
 * field that holds the node: the array of schema definitions the field
 * accepts at this position.
 *
 * The container is the nearest ancestor that is a registered container at
 * its own position, so a positional registration (a `cell` registered only
 * inside a `table`'s `row`) is found where it applies. Text blocks and
 * spans on the way up are skipped: the enclosing container of a span is the
 * container holding its text block, not the text block.
 *
 * Returns `undefined` when the path has no such ancestor: a path at the
 * document root, a path whose nearest object ancestor is not a registered
 * container, and a path that names no node.
 *
 * @public
 */
export function getEnclosingContainer(
  snapshot: TraversalSnapshot,
  path: Path,
):
  | {
      of: ReadonlyArray<OfDefinition>
      path: Path
    }
  | undefined {
  const descent = descendToParent(snapshot, path)
  if (!descent) {
    return undefined
  }
  return {
    of: descent.parent.field.of,
    path: descent.parentPath,
  }
}
