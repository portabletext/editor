// Keep in sync with `packages/editor/src/traversal/is-object.ts`.
import type {OfDefinition, PortableTextObject} from '@portabletext/schema'
import {isTypedObject} from '@portabletext/schema'
import {isTextBlockType} from '../schema/is-text-block-type'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Check if a node is an object node (not a text block or span) in the
 * array field whose `of` is given, or at the root when `of` is `undefined`.
 *
 * @internal
 */
export function isObject(
  snapshot: TraversalSnapshot,
  node: unknown,
  of: ReadonlyArray<OfDefinition> | undefined,
): node is PortableTextObject {
  return (
    isTypedObject(node) &&
    !isTextBlockType(snapshot.context.schema, of, node._type) &&
    node._type !== snapshot.context.schema.span.name
  )
}
