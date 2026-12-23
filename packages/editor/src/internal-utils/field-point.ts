import {walkPath, type TraversalSnapshot} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'

type ArrayRootSnapshot = TraversalSnapshot & {context: {value: Array<Node>}}

/**
 * Whether `point` names an empty array field rather than a node: the
 * document root while the value is empty, or a container's child array
 * field while it holds nothing. Such a point is the only caret position
 * the field has, so it is a position in its own right.
 */
export function isValidFieldPoint(
  snapshot: ArrayRootSnapshot,
  point: {path: Path; offset: number},
): boolean {
  return resolveFieldPoint(snapshot, point) !== undefined
}

/**
 * The field point `point` names, canonicalized so its owner is addressed
 * the way the walk addresses it, or `undefined` when `point` names
 * something else.
 */
export function resolveFieldPoint(
  snapshot: ArrayRootSnapshot,
  point: {path: Path; offset: number},
): Point | undefined {
  if (point.offset !== 0) {
    return undefined
  }

  if (point.path.length === 0) {
    return snapshot.context.value.length === 0
      ? {path: [], offset: 0}
      : undefined
  }

  const walk = walkPath(snapshot, point.path)

  if (
    walk.status !== 'found' ||
    walk.rest.length !== 1 ||
    typeof walk.rest[0] !== 'string'
  ) {
    return undefined
  }

  const owner = walk.nodes.at(-1)
  if (
    !owner?.children ||
    owner.children.fieldName !== walk.rest[0] ||
    owner.children.children.length > 0 ||
    owner.kind === 'text block'
  ) {
    return undefined
  }

  return {path: [...owner.path, owner.children.fieldName], offset: 0}
}

/**
 * The field point the node at `ownerPath` owns, or `undefined` when it
 * owns no empty field. The document root owns one while the value is
 * empty, and a container owns one while its child array is.
 */
export function fieldPointAt(
  snapshot: ArrayRootSnapshot,
  ownerPath: Path,
): Point | undefined {
  if (ownerPath.length === 0) {
    return resolveFieldPoint(snapshot, {path: [], offset: 0})
  }

  const walk = walkPath(snapshot, ownerPath)
  const fieldName =
    walk.status === 'found' && walk.rest.length === 0
      ? walk.nodes.at(-1)?.children?.fieldName
      : undefined

  if (fieldName === undefined) {
    return undefined
  }

  return resolveFieldPoint(snapshot, {
    path: [...ownerPath, fieldName],
    offset: 0,
  })
}
