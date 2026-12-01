import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {resolveContainerAt} from '../schema/resolve-container-at'
import {isNonArrayObject} from '../utils/is-non-array-object'
import type {TraversalSnapshot} from './traversal-snapshot'
import {hasNodeSegmentFrom, walkPath, type WalkedNode} from './walk-path'

/**
 * Get the node at a given path.
 *
 * Node segments can be keyed (`{_key}`, resolved by matching `_key`) or
 * indexed (numbers, resolved by index). Either way, a field name string
 * names the structural descent between every two node segments:
 * `[{_key:'b1'}, 'children', {_key:'s1'}]` and `[0, 'children', 0]`
 * both address the first block's span. A compact path that leaves the
 * field out, such as `[0, 0]`, addresses nothing and returns `undefined`.
 *
 * A keyed segment names the first sibling with its `_key`, so a
 * segment of the returned `path` is keyed for the first sibling with a
 * usable `_key`, and numeric for a later sibling with the same `_key`
 * and for a node normalization has not keyed yet. Given a
 * `blockIndexMap` built from the snapshot's value, the returned `path`
 * names the returned node:
 * `getNode(snapshot, entry.path).node === entry.node`.
 *
 * A path that ends in data addresses the node that owns the data. The
 * data can be a primitive field (`[{_key:'b1'}, 'style']`), an
 * annotation in `markDefs` (`[{_key:'b1'}, 'markDefs', {_key:'m1'}]`),
 * or anything inside a field that is not the node's structural child
 * array, such as the content of a container that is not registered or
 * an inline object's own array. Each resolves to the node that holds
 * the field. Use `getAnnotation` to resolve an annotation itself.
 *
 * @public
 */
export function getNode(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: Node; path: Path} | undefined {
  const result = resolveNode(snapshot, path)

  switch (result.status) {
    case 'found':
      return result.entry
    case 'unreachable':
      return result.owner
    case 'missing':
      return undefined
  }
}

/**
 * Result of walking a path against a snapshot.
 *
 * `unreachable` is the one outcome that means "structurally impossible
 * by design": the path digs past a field into a keyed/indexed segment
 * that no structural walk reaches (e.g. an annotation in `markDefs`, or
 * the content of a container that is not registered). `owner` is the
 * node whose data the path digs into, or `undefined` when the tail
 * starts with the node's structural child field (e.g. a range segment
 * after `children`), which names no data. Every other
 * negative outcome is `missing`; on those branches a caller bug and a
 * benign race (the node removed by a concurrent edit) produce the
 * same state, so they cannot be told apart.
 */
export type ResolveNodeResult =
  | {status: 'found'; entry: {node: Node; path: Path}}
  | {status: 'missing'}
  | {status: 'unreachable'; owner: {node: Node; path: Path} | undefined}

export function resolveNode(
  snapshot: TraversalSnapshot,
  path: Path,
): ResolveNodeResult {
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return {status: 'missing'}
  }

  const node = walk.nodes.at(-1)

  if (!node || !isNonArrayObject(node.node)) {
    return {status: 'missing'}
  }

  const entry = {node: node.node, path: node.path}

  if (hasNodeSegmentFrom(walk.rest, 0)) {
    return {
      status: 'unreachable',
      owner:
        walk.rest[0] === structuralFieldName(snapshot, node)
          ? undefined
          : entry,
    }
  }

  return {status: 'found', entry}
}

/**
 * The node's structural child field, named by its kind or registration even
 * when the field holds no array.
 */
function structuralFieldName(
  snapshot: TraversalSnapshot,
  node: WalkedNode,
): string | undefined {
  if (node.children) {
    return node.children.fieldName
  }

  if (node.kind === 'text block') {
    return 'children'
  }

  const container = resolveContainerAt(
    snapshot.context.containers,
    snapshot.context.value,
    node.path,
  )

  return container && 'field' in container ? container.field.name : undefined
}
