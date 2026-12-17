import {walkPath, type WalkedNode} from '@portabletext/traversal'
import {getValue} from '../../internal-utils/get-value'
import {hasNodeSegmentFrom} from '../../paths/walked-node'
import type {Editor} from '../interfaces/editor'
import type {EngineOperation} from '../interfaces/operation'
import type {Path} from '../interfaces/path'
import {resolveMoveTarget, type MoveTarget} from './move-target'

/**
 * What an operation's path addresses, resolved once by `apply` before any
 * listener, ref or change sees the operation.
 *
 * - `root`: the editor's top-level value (`set`/`unset` at `[]`).
 * - `node`: the node at the last of `nodes`, with `propertyPath` naming a
 *   property on it (empty for the node itself).
 * - `position`: index `0` of the empty structural child array of the last
 *   of `ownerNodes` (the root when empty), the one index an `insert` may
 *   name where no sibling is.
 * - `data`: a data path (`dataPath`) inside the node at the last of
 *   `nodes`, through a field other than its structural child field
 *   (`markDefs`, `marks`, a block object's own array).
 * - `selection`: a `set.selection` whose points are all addressable paths.
 * - `move`: a `move` that changes the document (see `resolveMoveTarget`).
 *
 * `undefined` means the operation addresses nothing.
 */
export type OperationTarget =
  | {kind: 'root'}
  | {kind: 'node'; nodes: Array<WalkedNode>; propertyPath: Array<string>}
  | {kind: 'position'; ownerNodes: Array<WalkedNode>; index: number}
  | {kind: 'data'; nodes: Array<WalkedNode>; dataPath: Path}
  | {kind: 'selection'}
  | MoveTarget

export function resolveOperationTarget(
  editor: Editor,
  operation: EngineOperation,
): OperationTarget | undefined {
  if (operation.type === 'set.selection') {
    const {newProperties} = operation
    const points = newProperties
      ? [newProperties.anchor, newProperties.focus]
      : []

    return points.every(
      (point) =>
        point === undefined ||
        walkPath(editor.snapshot, point.path).status !== 'invalid',
    )
      ? {kind: 'selection'}
      : undefined
  }

  if (operation.type === 'move') {
    return resolveMoveTarget(editor, operation)
  }

  const {path} = operation

  if (path.length === 0) {
    return operation.type === 'set' || operation.type === 'unset'
      ? {kind: 'root'}
      : undefined
  }

  const walk = walkPath(editor.snapshot, path)

  if (walk.status === 'invalid') {
    return undefined
  }

  if (walk.status === 'missing') {
    // An insert names an existing sibling, except in an empty array, where
    // `[0]` 'before' names the item the insert puts there. Any other index
    // addresses nothing, and the patch it would produce would not apply.
    return operation.type === 'insert' &&
      operation.position === 'before' &&
      walk.segmentIndex === path.length - 1 &&
      path[path.length - 1] === 0 &&
      walk.siblings.length === 0
      ? {kind: 'position', ownerNodes: walk.nodes, index: 0}
      : undefined
  }

  if (walk.nodes.length === 0) {
    return undefined
  }

  if (hasNodeSegmentFrom(walk.rest, 0)) {
    return indexesIntoPrimitive(walk.nodes.at(-1)!.node, walk.rest)
      ? undefined
      : {kind: 'data', nodes: walk.nodes, dataPath: walk.rest}
  }

  return {
    kind: 'node',
    nodes: walk.nodes,
    propertyPath: walk.rest as Array<string>,
  }
}

/**
 * Whether an index or key in `path` addresses into a string, number or
 * boolean in `value`. Sanity leaves the value unchanged for such a path,
 * where `applyAll` throws.
 */
function indexesIntoPrimitive(value: unknown, path: Path): boolean {
  let current = value

  for (const segment of path) {
    if (
      typeof segment !== 'string' &&
      (typeof current === 'string' ||
        typeof current === 'number' ||
        typeof current === 'boolean')
    ) {
      return true
    }

    current = getValue(current, [segment])
  }

  return false
}
