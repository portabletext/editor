import {
  comparePoints,
  getNode,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {EditorSelectionPoint} from '../types/editor'
import type {Path} from '../types/paths'
import {getBlockStartPoint} from '../utils/util.get-block-start-point'

/**
 * @public
 */
export function isAtTheStartOfBlock(path: Path): EditorSelector<boolean> {
  return (snapshot) => {
    const selection = snapshot.context.selection
    if (!selection) {
      return false
    }

    const boundary = getBlockStartPoint(snapshot, path)
    return (
      boundary !== undefined &&
      isPointAtBoundary(snapshot, selection.focus, boundary) &&
      isPointAtBoundary(snapshot, selection.anchor, boundary)
    )
  }
}

function isPointAtBoundary(
  snapshot: TraversalSnapshot,
  point: EditorSelectionPoint,
  boundary: EditorSelectionPoint,
) {
  // `comparePoints` ignores the tail of a path that extends past the other,
  // so a descendant of the boundary node would otherwise compare equal.
  return (
    getNode(snapshot, point.path)?.node ===
      getNode(snapshot, boundary.path)?.node &&
    comparePoints(snapshot, point, boundary) === 0
  )
}
