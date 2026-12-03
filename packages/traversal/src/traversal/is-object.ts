// Keep in sync with `packages/editor/src/traversal/is-object.ts`.
import type {PortableTextObject} from '@portabletext/schema'
import {isTypedObject} from '@portabletext/schema'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Check if a node is an object node (not a text block or span).
 *
 * @internal
 */
export function isObject(
  snapshot: TraversalSnapshot,
  node: unknown,
): node is PortableTextObject {
  return (
    isTypedObject(node) &&
    node._type !== snapshot.context.schema.block.name &&
    node._type !== snapshot.context.schema.span.name
  )
}
