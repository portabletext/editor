// Keep in sync with `packages/editor/src/traversal/get-text-block.ts`.
import type {PortableTextTextBlock} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {isTextBlockIn} from '../schema/is-text-block-type'
import {getNode} from './get-node'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkedNode, walkPath} from './walk-path'

/**
 * Get the text block at a given path. Returns `undefined` for a text block inside another text block's `children`.
 *
 * @public
 */
export function getTextBlock(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: PortableTextTextBlock; path: Path} | undefined {
  const entry = getNode(snapshot, path)

  if (!entry) {
    return undefined
  }

  const node = walkedNode(walkPath(snapshot, entry.path))

  if (
    node?.kind !== 'text block' ||
    !isTextBlockIn(snapshot.context.schema, node.container?.field.of, node.node)
  ) {
    return undefined
  }

  return {node: node.node, path: entry.path}
}
