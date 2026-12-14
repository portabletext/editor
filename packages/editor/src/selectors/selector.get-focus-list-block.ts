import type {PortableTextListBlock} from '@portabletext/schema'
import type {EditorSelector} from '../editor/editor-selector'
import type {BlockPath} from '../types/paths'
import {hasListProperties} from '../utils/util.is-list-block'
import {getFocusTextBlock} from './selector.get-focus-text-block'

/**
 * Returns the list block containing the focus selection, resolved at any
 * depth.
 *
 * @public
 */
export const getFocusListBlock: EditorSelector<
  {node: PortableTextListBlock; path: BlockPath} | undefined
> = (snapshot) => {
  const focusTextBlock = getFocusTextBlock(snapshot)

  return focusTextBlock && hasListProperties(focusTextBlock.node)
    ? {node: focusTextBlock.node, path: focusTextBlock.path}
    : undefined
}
