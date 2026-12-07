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
  return type === schema.block.name || isRenamedTextBlockType(of, type)
}

/**
 * Whether the array field whose `of` is given accepts text blocks under the
 * name `type`. Container registrations never hold the root block name, so
 * the container resolvers, which have no schema, need only this half of
 * {@link isTextBlockType}.
 */
export function isRenamedTextBlockType(
  of: ReadonlyArray<OfDefinition> | undefined,
  type: string,
): boolean {
  return (
    of?.some((member) => member.type === 'block' && member.name === type) ??
    false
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
