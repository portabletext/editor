// Keep in sync with `packages/editor/src/internal-utils/build-index-maps.ts`.
import type {Node} from '../src/engine/interfaces/node'
import type {Path} from '../src/engine/interfaces/path'
import {serializePath} from '../src/paths/serialize-path'
import type {RegisteredContainer} from '../src/schema/container-types'
import {getNodeChildren} from '../src/traversal/get-children'
import type {TraversalSnapshot} from '../src/traversal/traversal-snapshot'
import type {KeyedSegment} from '../src/types/paths'
import type {BlockIndexMap} from './block-index-map'

type EditorContext = TraversalSnapshot['context']

/**
 * Mutates `blockIndexMap` in place. Used for initial engine population and
 * tests. During operation application the map is maintained incrementally
 * by `transform-block-index-map` helpers.
 */
export function buildIndexMaps(
  context: Pick<EditorContext, 'schema' | 'value' | 'containers'>,
  {
    blockIndexMap,
  }: {
    blockIndexMap: BlockIndexMap
  },
): void {
  blockIndexMap.clear()
  for (let blockIndex = 0; blockIndex < context.value.length; blockIndex++) {
    const block = context.value.at(blockIndex)
    if (block == null || block._key === undefined) {
      // Unkeyed transient blocks (e.g. inserted by a remote patch before
      // normalization assigns a `_key`) cannot be addressed by keyed path,
      // so they are not indexed, mirroring `collectDescendantIndexes`.
      continue
    }
    const blockSegment: KeyedSegment = {_key: block._key}
    const blockPath: Path = [blockSegment]
    const blockKey = serializePath(blockPath)
    blockIndexMap.add(blockKey, blockIndex)
    collectDescendantIndexes(
      context,
      block,
      blockPath,
      undefined,
      blockIndexMap,
    )
  }
}

function collectDescendantIndexes(
  context: Pick<EditorContext, 'schema' | 'containers'>,
  node: Node,
  nodePath: Path,
  parent: RegisteredContainer | undefined,
  blockIndexMap: BlockIndexMap,
): void {
  const result = getNodeChildren(context, node, parent)
  if (!result) {
    return
  }

  for (let i = 0; i < result.children.length; i++) {
    const child = result.children[i]!
    if (!child?._key) {
      continue
    }

    const childSegment: KeyedSegment = {_key: child._key}
    const childPath: Path = [...nodePath, result.fieldName, childSegment]
    const childKey = serializePath(childPath)
    blockIndexMap.add(childKey, i)

    collectDescendantIndexes(
      context,
      child,
      childPath,
      result.parent,
      blockIndexMap,
    )
  }
}
