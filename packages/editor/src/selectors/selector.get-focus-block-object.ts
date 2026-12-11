import type {PortableTextObject} from '@portabletext/schema'
import {getContainer, getTextBlock, walkPath} from '@portabletext/traversal'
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

  if (getTextBlock(snapshot, focusBlock.path)) {
    return undefined
  }

  const walk = walkPath(snapshot, focusBlock.path)
  if (walk.status === 'found' && walk.nodes.at(-1)?.kind === 'text block') {
    return undefined
  }

  if (getContainer(snapshot, focusBlock.path) !== undefined) {
    return undefined
  }

  return {
    node: focusBlock.node as PortableTextObject,
    path: focusBlock.path,
  }
}
