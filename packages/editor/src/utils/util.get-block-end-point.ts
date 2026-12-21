import {isSpan} from '@portabletext/schema'
import {
  getBlock,
  getLastChild,
  getTextBlock,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import type {EditorSelectionPoint} from '../types/editor'
import type {Path} from '../types/paths'

/**
 * @public
 */
export function getBlockEndPoint(
  snapshot: TraversalSnapshot,
  path: Path,
): EditorSelectionPoint | undefined {
  const block = getBlock(snapshot, path)
  if (!block) {
    return undefined
  }

  const lastChild = getTextBlock(snapshot, block.path)
    ? getLastChild(snapshot, block.path)
    : undefined

  return {
    path: lastChild?.path ?? block.path,
    offset:
      lastChild && isSpan(snapshot.context, lastChild.node)
        ? lastChild.node.text.length
        : 0,
  }
}
