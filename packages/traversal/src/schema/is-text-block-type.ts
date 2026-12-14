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
 * Whether `node` is a text block in the array field whose `of` is given, or
 * at the root when `of` is `undefined`. Pass a container's `field.of`, or
 * `undefined` for the document root.
 *
 * The field decides which names are text blocks: inside one, they are
 * exactly the names its `{type: 'block'}` members resolve to (`name` when
 * the member has one, the schema's block name otherwise), so a field that
 * renames the text block accepts only that name, and a field that declares
 * no `{type: 'block'}` member holds no text blocks at all. At the root the
 * text block is the schema's block name. A node also needs a `children`
 * array to be a text block.
 *
 * Unlike `getTextBlock`, this judges a node you already hold, so it needs
 * no snapshot and no path, and it says nothing about where the node sits:
 * a matching node nested inside another text block's `children` is a text
 * block here and not to `getTextBlock`.
 *
 * @example
 * ```ts
 * import type {Schema} from '@portabletext/schema'
 * import {isTextBlockIn} from '@portabletext/traversal'
 *
 * // A schema whose block name is `block`.
 * declare const schema: Schema
 *
 * const block = {_type: 'block', _key: 'b1', children: []}
 * const paragraph = {_type: 'paragraph', _key: 'b2', children: []}
 *
 * isTextBlockIn(schema, undefined, block) // true
 * isTextBlockIn(schema, undefined, paragraph) // false
 *
 * // A field that renames the text block accepts only the new name.
 * isTextBlockIn(schema, [{type: 'block', name: 'paragraph'}], paragraph) // true
 * isTextBlockIn(schema, [{type: 'block', name: 'paragraph'}], block) // false
 *
 * // A field with no `{type: 'block'}` member holds no text blocks.
 * isTextBlockIn(schema, [{type: 'image'}], block) // false
 *
 * // A text block always has a `children` array.
 * isTextBlockIn(schema, undefined, {_type: 'block', _key: 'b3'}) // false
 * ```
 *
 * @public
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
