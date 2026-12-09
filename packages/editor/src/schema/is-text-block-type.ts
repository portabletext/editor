// Keep in sync with `packages/traversal/src/schema/is-text-block-type.ts`.
import {
  isTypedObject,
  type OfDefinition,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'

/**
 * Whether `type` names a text block in the array field whose `of` is given,
 * or at the root when `of` is `undefined`. The root block name is a text
 * block everywhere, and a field can add another name with a
 * `{type: 'block', name}` member, which applies in that field only.
 */
export function isTextBlockType(
  schema: Schema,
  of: ReadonlyArray<OfDefinition> | undefined,
  type: string,
): boolean {
  return (
    type === schema.block.name ||
    (of?.some((member) => member.type === 'block' && member.name === type) ??
      false)
  )
}

/**
 * Whether `node` is a text block, with a `children` array, in the array
 * field whose `of` is given, or at the root when `of` is `undefined`.
 */
export function isTextBlockIn(
  schema: Schema,
  of: ReadonlyArray<OfDefinition> | undefined,
  node: unknown,
): node is PortableTextTextBlock {
  return (
    isTypedObject(node) &&
    isTextBlockType(schema, of, node._type) &&
    Array.isArray(node['children'])
  )
}
