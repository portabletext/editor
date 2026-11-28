import type {PortableTextBlock} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {getDeclarationsInScope} from '../schema/declarations-in-scope'
import {getPathSubSchema} from '../traversal/get-path-sub-schema'
import type {TraversalSnapshot} from '../traversal/traversal-snapshot'
import {parseBlock} from '../utils/parse-blocks'

/**
 * Parse `block` strictly against the schema that applies where it is about
 * to land. A block landing inside a container is validated against that
 * container's sub-schema, and the root schema applies without a
 * `destinationPath` (an empty editor). Returns `undefined` when the block is
 * not allowed there.
 */
export function parseBlockAtDestination({
  snapshot,
  block,
  destinationPath,
  keyGenerator,
}: {
  snapshot: TraversalSnapshot
  block: unknown
  destinationPath: Path | undefined
  keyGenerator: () => string
}): PortableTextBlock | undefined {
  return parseBlock({
    block,
    keyGenerator,
    profile: 'strict',
    schema: destinationPath
      ? getPathSubSchema(snapshot, destinationPath)
      : snapshot.context.schema,
    scope: destinationPath
      ? getDeclarationsInScope(snapshot, destinationPath)
      : undefined,
  })
}
