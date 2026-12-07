// Keep in sync with `packages/editor/src/traversal/get-annotation.ts`.
import type {PortableTextObject} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {nodeSegmentAt} from '../paths/node-segment'
import {isTextBlockIn} from '../schema/is-text-block-type'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkPath} from './walk-path'

/**
 * Get the annotation at a given path.
 *
 * Annotations live in `markDefs` on a text block, alongside `children`
 * rather than inside it, so they aren't reachable through `getNode`.
 * `getAnnotation` resolves a path of the shape
 * `[..., {_key: block}, 'markDefs', {_key: annotation}, ...]` to the
 * annotation node on the enclosing text block. The annotation segment can
 * also be an index into `markDefs`, and a negative index counts from the
 * end.
 *
 * @public
 */
export function getAnnotation(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: PortableTextObject; path: Path} | undefined {
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return undefined
  }

  const block = walk.nodes.at(-1)
  const [fieldSegment, annotationSegment] = walk.rest

  if (
    !block ||
    fieldSegment !== 'markDefs' ||
    (!isKeyedSegment(annotationSegment) &&
      typeof annotationSegment !== 'number') ||
    block.kind !== 'text block' ||
    !isTextBlockIn(
      snapshot.context.schema,
      block.container?.field.of,
      block.node,
    )
  ) {
    return undefined
  }

  const markDefs = block.node.markDefs ?? []
  const index = isKeyedSegment(annotationSegment)
    ? markDefs.findIndex((markDef) => markDef._key === annotationSegment._key)
    : annotationSegment < 0
      ? markDefs.length + annotationSegment
      : annotationSegment
  const annotation = markDefs[index]

  if (index < 0 || !annotation) {
    return undefined
  }

  return {
    node: annotation,
    path: [...block.path, 'markDefs', nodeSegmentAt(markDefs, index)],
  }
}
