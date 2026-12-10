// Keep in sync with `packages/traversal/src/schema/is-text-block-type.ts`.
import {
  isTypedObject,
  type OfDefinition,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'

/**
 * Whether `type` names a text block in the array field whose `of` is given,
 * or at the root when `of` is `undefined`. The field decides: inside one,
 * the text blocks are exactly the names its `{type: 'block'}` members
 * resolve to (`name` when it has one, the root block name otherwise), so a
 * field that renames the text block accepts only that name, and a field
 * that declares no `{type: 'block'}` member holds no text blocks at all.
 * At the root the text block is the root block name. This mirrors
 * `getSubSchema`, which resolves a field's `block.name` the same way.
 */
export function isTextBlockType(
  schema: Schema,
  of: ReadonlyArray<OfDefinition> | undefined,
  type: string,
): boolean {
  return of
    ? of.some(
        (member) =>
          member.type === 'block' &&
          (member.name ?? schema.block.name) === type,
      )
    : type === schema.block.name
}

/**
 * Whether the array field whose `of` is given renames a text block to
 * `type`. The container resolvers have no schema, and need only this half
 * of {@link isTextBlockType}: the one name it cannot see, the root block
 * name an unnamed `{type: 'block'}` member resolves to, is never a
 * container registration, since {@link isTextBlockType} already rejects it
 * at the root.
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
