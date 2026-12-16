import {isSpan} from '@portabletext/schema'
import {getNearestSpan, getNodes} from '@portabletext/traversal'
import type {Editor} from '../interfaces/editor'
import type {Path} from '../interfaces/path'
import type {Point} from '../interfaces/point'
import {commonPath} from '../path/common-path'
import {isSiblingPath} from '../path/is-sibling-path'

/**
 * Where a caret inside the node at `removedPath` goes when the node is
 * removed: the span nearest to it in document order, or, with no span
 * around it, the first span inside it, or `null`.
 *
 * Reads the document before the removal: `getNearestSpan` anchors on the
 * removed node's position, so the node must still be in the tree (and in
 * `indexMap`) to resolve document order for keyed segments. `removedPath`
 * must be keyed where the node can be addressed by key, or it neither
 * matches a keyed sibling nor counts as one in `isSiblingPath`.
 *
 * The first span inside the removed node is not a point that survives the
 * removal. Normalization and selection validation repair it.
 */
export function getRemovalNearest(
  editor: Editor,
  removedPath: Path,
): Point | null {
  const previousSpan = getNearestSpan(editor.snapshot, removedPath, {
    direction: 'backward',
  })
  const nextSpan = getNearestSpan(editor.snapshot, removedPath, {
    direction: 'forward',
  })

  const preferNext =
    nextSpan !== undefined &&
    (previousSpan === undefined ||
      (!isSiblingPath(previousSpan.path, removedPath) &&
        commonPath(previousSpan.path, removedPath).length <=
          commonPath(nextSpan.path, removedPath).length))

  if (preferNext) {
    return {path: nextSpan.path, offset: 0}
  }

  if (previousSpan) {
    return {path: previousSpan.path, offset: previousSpan.node.text.length}
  }

  const [ownSpan] = getNodes(editor.snapshot, {
    at: removedPath,
    match: (node) => isSpan({schema: editor.snapshot.context.schema}, node),
  })

  return ownSpan ? {path: ownSpan.path, offset: 0} : null
}
