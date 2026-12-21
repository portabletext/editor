import type {
  EditorSelectionPoint,
  EditorSnapshot,
  Path,
} from '@portabletext/editor'
import {getBlockEndPoint, getBlockStartPoint} from '@portabletext/editor/utils'
import {getFirstChild, getLastChild} from '@portabletext/traversal'

/** The point at the start of the cell's first block. */
export function cellStartPoint(
  snapshot: EditorSnapshot,
  cellPath: Path,
): EditorSelectionPoint | undefined {
  const firstChild = getFirstChild(snapshot, cellPath)
  return firstChild && getBlockStartPoint(snapshot, firstChild.path)
}

/** The point at the end of the cell's last block. */
export function cellEndPoint(
  snapshot: EditorSnapshot,
  cellPath: Path,
): EditorSelectionPoint | undefined {
  const lastChild = getLastChild(snapshot, cellPath)
  return lastChild && getBlockEndPoint(snapshot, lastChild.path)
}
