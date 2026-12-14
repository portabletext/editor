import {
  isTextBlock,
  type PortableTextListBlock,
  type PortableTextTextBlock,
} from '@portabletext/schema'
import type {EditorContext} from '../editor/editor-snapshot'

export function isListBlock(
  context: Pick<EditorContext, 'schema'>,
  block: unknown,
): block is PortableTextListBlock {
  return isTextBlock(context, block) && hasListProperties(block)
}

export function hasListProperties(
  block: PortableTextTextBlock,
): block is PortableTextListBlock {
  return block.level !== undefined && block.listItem !== undefined
}
