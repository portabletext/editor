import {isTextBlockNode} from '@portabletext/schema'
import type {PortableTextObject} from '@portabletext/schema'
import {getContainer} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {BlockPath} from '../types/paths'
import {getFocusBlock} from './selector.get-focus-block'

/**
 * Returns the void block object containing the focus selection, resolved at
 * any depth.
 *
 * Excludes text blocks and editable containers (which have their own children
 * and are not "void"). When the focus is at root, behavior is unchanged.
 *
 * @public
 */
export const getFocusBlockObject: EditorSelector<
  {node: PortableTextObject; path: BlockPath} | undefined
> = (snapshot) => {
  const focusBlock = getFocusBlock(snapshot)

  if (!focusBlock) {
    return undefined
  }

  if (isTextBlockNode(snapshot.context, focusBlock.node)) {
    return undefined
  }

  if (getContainer(snapshot, focusBlock.path) !== undefined) {
    return undefined
  }

  return {node: focusBlock.node, path: focusBlock.path}
}
