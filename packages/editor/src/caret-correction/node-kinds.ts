import {
  isTypedObject,
  type PortableTextObject,
  type PortableTextSpan,
  type PortableTextTextBlock,
} from '@portabletext/schema'
import type {NodeKind} from '@portabletext/traversal'

/**
 * A text block as the correction rules may read it: the kind vouches for
 * the position, not for the shape, so every field a malformed node can
 * arrive without is optional. `children` is the one the rules that walk
 * children require, through {@link hasChildren}.
 */
type TextBlockNode = Partial<PortableTextTextBlock> & {_type: string}

/**
 * Whether `kind` says the node at this position is a text block. Narrows
 * the node, so it covers a block a container field renames, which the
 * root-schema predicates reject.
 */
export function isTextBlockAt(
  kind: NodeKind | undefined,
  node: unknown,
): node is TextBlockNode {
  return kind === 'text block' && isTypedObject(node)
}

/**
 * Narrows the node of an entry whose {@link NodeKind} already says it is a
 * text block to one the rules can walk the children of.
 */
export function hasChildren(
  node: unknown,
): node is {children: Array<PortableTextSpan | PortableTextObject>} {
  return isTypedObject(node) && Array.isArray(node['children'])
}
