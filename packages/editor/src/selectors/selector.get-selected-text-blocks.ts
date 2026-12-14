import type {PortableTextTextBlock} from '@portabletext/schema'
import {
  getEnclosingBlock,
  getNodes,
  getTextBlock,
  pathEquals,
} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {Path} from '../engine/interfaces/path'
import {getSelectionEndPoint} from '../utils/util.get-selection-end-point'
import {getSelectionStartPoint} from '../utils/util.get-selection-start-point'

/**
 * Returns the text blocks touched by the selection, resolved at any depth.
 *
 * Walks the tree between the selection endpoints and returns every text
 * block found, regardless of container nesting. For toolbar state and
 * anywhere that needs "text blocks with text in the selection".
 *
 * @public
 */
export const getSelectedTextBlocks: EditorSelector<
  Array<{node: PortableTextTextBlock; path: Path}>
> = (snapshot) => {
  const selection = snapshot.context.selection

  if (!selection) {
    return []
  }

  const startPoint = getSelectionStartPoint(selection)
  const endPoint = getSelectionEndPoint(selection)

  if (!startPoint || !endPoint) {
    return []
  }

  // Fast path: when both endpoints sit inside the same text block - the
  // common case for toolbar state on a collapsed or single-block
  // selection - skip the range walk entirely. The range walk visits
  // every descendant in document order between the endpoints; that's
  // O(tree) work and gets very expensive in deeply nested containers.
  const startBlock = getEnclosingBlock(snapshot, startPoint.path)
  const endBlock = getEnclosingBlock(snapshot, endPoint.path)
  if (startBlock && endBlock && pathEquals(startBlock.path, endBlock.path)) {
    const textBlock = getTextBlock(snapshot, startBlock.path)

    if (textBlock) {
      return [textBlock]
    }
  }

  const result: Array<{node: PortableTextTextBlock; path: Path}> = []

  for (const entry of getNodes(snapshot, {
    from: startPoint.path,
    to: endPoint.path,
    // Saves a `getTextBlock` path walk for nodes without a `children` array,
    // such as spans. `getNodes` still visits them, and `getTextBlock` alone
    // decides what is returned.
    match: (node) => 'children' in node && Array.isArray(node.children),
  })) {
    const textBlock = getTextBlock(snapshot, entry.path)

    if (textBlock) {
      result.push(textBlock)
    }
  }

  return result
}
