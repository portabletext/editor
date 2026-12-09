import {
  isTypedObject,
  type PortableTextObject,
  type PortableTextSpan,
} from '@portabletext/schema'

/**
 * Narrows the node of an entry whose `kind` already says it is a text
 * block. The kind is resolved for the node's position, so it also covers a
 * block a container field renames, which the root-schema predicates reject.
 */
export function hasChildren(
  node: unknown,
): node is {children: Array<PortableTextSpan | PortableTextObject>} {
  return isTypedObject(node) && Array.isArray(node['children'])
}
