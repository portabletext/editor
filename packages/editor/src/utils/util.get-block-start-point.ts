import {
  getBlock,
  getFirstChild,
  getTextBlock,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import type {EditorSelectionPoint} from '../types/editor'
import type {Path} from '../types/paths'

/**
 * @public
 */
export function getBlockStartPoint(
  snapshot: TraversalSnapshot,
  path: Path,
): EditorSelectionPoint | undefined {
  const block = getBlock(snapshot, path)
  if (!block) {
    return undefined
  }

  const firstChild = getTextBlock(snapshot, block.path)
    ? getFirstChild(snapshot, block.path)
    : undefined

  return {
    path: firstChild?.path ?? block.path,
    offset: 0,
  }
}
