import {getPathSubSchema} from '@portabletext/traversal'

/**
 * The name a text block has beside the block at `path`: the field holding
 * that block decides, so it is the renamed name inside a field that renames
 * the text block and the root block name at the document root.
 */
export function textBlockNameAt(
  snapshot: Parameters<typeof getPathSubSchema>[0],
  path: Parameters<typeof getPathSubSchema>[1],
): string {
  return (
    getPathSubSchema(snapshot, path)?.block.name ??
    snapshot.context.schema.block.name
  )
}
