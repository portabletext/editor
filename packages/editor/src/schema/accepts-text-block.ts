// Keep in sync with the private `acceptsTextBlock` in
// `packages/traversal/src/traversal/get-union-schema.ts`, so the editor and
// traversal agree on which fields hold text blocks.
import type {OfDefinition} from '@portabletext/schema'

/**
 * Whether the array field whose `of` is given holds text blocks, or the
 * document root when `of` is `undefined`, which always holds them. A field
 * holds text blocks exactly when it declares a `{type: 'block'}` member,
 * whatever name that member gives them.
 */
export function acceptsTextBlock(
  of: ReadonlyArray<OfDefinition> | undefined,
): boolean {
  return of ? of.some((member) => member.type === 'block') : true
}
