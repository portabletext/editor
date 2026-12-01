import type {PortableTextObject} from '@portabletext/schema'
import {isObjectNode} from '@portabletext/schema'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Check if a node is an object node (not a text block or span).
 *
 * @public
 */
export function isObject(
  snapshot: TraversalSnapshot,
  node: unknown,
): node is PortableTextObject {
  return isObjectNode(snapshot.context, node)
}
