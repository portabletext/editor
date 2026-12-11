import type {PortableTextTextBlock} from '@portabletext/schema'
import {getTextBlock} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {BlockPath} from '../types/paths'
import {getAnchorBlock} from './selector.get-anchor-block'

/**
 * Returns the text block containing the anchor selection, resolved at any
 * depth.
 *
 * @public
 */
export const getAnchorTextBlock: EditorSelector<
  {node: PortableTextTextBlock; path: BlockPath} | undefined
> = (snapshot) => {
  const anchorBlock = getAnchorBlock(snapshot)

  return anchorBlock ? getTextBlock(snapshot, anchorBlock.path) : undefined
}
