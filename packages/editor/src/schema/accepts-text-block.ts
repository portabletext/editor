import type {OfDefinition} from '@portabletext/schema'
import type {EditorSchema} from '../editor/editor-schema'

/**
 * Whether the array field whose `of` is given holds text blocks, or the
 * document root when `of` is `undefined`, which always holds them.
 */
export function acceptsTextBlock(
  schema: EditorSchema,
  of: ReadonlyArray<OfDefinition> | undefined,
): boolean {
  return of ? of.some((member) => member.type === schema.block.name) : true
}
