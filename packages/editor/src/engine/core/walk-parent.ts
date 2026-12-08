import {isTypedObject} from '@portabletext/schema'
import {
  walkPath,
  type NodeKind,
  type TraversalSnapshot,
  type WalkedNode,
} from '@portabletext/traversal'
import {parseRangeSegment} from '../../internal-utils/range-segment'
import {isTextBlockType} from '../../schema/is-text-block-type'
import type {RegisteredContainer} from '../../schema/resolve-containers'
import {isKeyedSegment} from '../../utils/util.is-keyed-segment'
import type {Path} from '../interfaces/path'

/**
 * The node whose array holds the node `path` addresses, found by walking
 * only the parent path. The rest of `path` (a field name, the node segment
 * and any trailing field names) is checked against the same rule without a
 * lookup, so a path that breaks it addresses no parent. Returns `undefined`
 * for a top-level node and for a path that addresses no array.
 *
 * The node at `path` itself is never looked up, so its parent is found
 * whether or not it exists.
 */
export function walkParent(
  snapshot: TraversalSnapshot,
  path: Path,
): WalkedNode | undefined {
  const lastNodeSegmentIndex = path.findLastIndex(isNodeSegment)
  const fieldSegmentIndex = lastNodeSegmentIndex - 1

  if (
    fieldSegmentIndex < 1 ||
    typeof path[fieldSegmentIndex] !== 'string' ||
    !followsRule(path, fieldSegmentIndex)
  ) {
    return undefined
  }

  const walk = walkPath(snapshot, path.slice(0, fieldSegmentIndex))

  if (walk.status !== 'found' || walk.rest.length > 0) {
    return undefined
  }

  return walk.nodes.at(-1)
}

/**
 * The kind of `node` as a child of a node of kind `parentKind`.
 * `container` is the registration whose field holds the node: a field can
 * accept a text block under its own name, so the kind is positional.
 */
export function childKind(
  context: Pick<TraversalSnapshot['context'], 'schema'>,
  parentKind: NodeKind | undefined,
  node: unknown,
  container: RegisteredContainer | undefined,
): NodeKind | undefined {
  if (!isTypedObject(node)) {
    return undefined
  }

  if (parentKind === 'text block') {
    return node._type === context.schema.span.name ? 'span' : 'object'
  }

  return isTextBlockType(context.schema, container?.field.of, node._type)
    ? 'text block'
    : 'object'
}

function isNodeSegment(
  segment: Path[number] | undefined,
): segment is number | {_key: string} {
  return isKeyedSegment(segment) || typeof segment === 'number'
}

/**
 * Whether a path tail holds only segments of the `Path` type and keeps a
 * field name between every two node segments, the rule `walkPath` checks.
 */
function followsRule(path: Path, from: number): boolean {
  for (let index = from; index < path.length; index++) {
    const segment = path[index]

    if (
      typeof segment !== 'string' &&
      !isNodeSegment(segment) &&
      !parseRangeSegment(segment)
    ) {
      return false
    }

    if (
      index > from &&
      isNodeSegment(path[index - 1]) &&
      isNodeSegment(segment)
    ) {
      return false
    }
  }
  return true
}
