import {pathContains, walkPath, type WalkedNode} from '@portabletext/traversal'
import type {Editor} from '../interfaces/editor'
import type {MoveOperation} from '../interfaces/operation'
import type {Path} from '../interfaces/path'

/**
 * What a `move` resolves to on the document before the move: the node it
 * moves, the child array it lands in (`ownerNodes` empty for the root),
 * and the index there, counted in that array as it is before the node
 * leaves its own.
 */
export type MoveTarget = {
  kind: 'move'
  /**
   * `from` and `path` in keyed form: a segment is `{_key}` where its node
   * has a key no earlier sibling shares, and stays a number where it has
   * none. An anchor at index `0` of an empty array stays
   * `[...arrayPath, 0]`.
   */
  from: Path
  path: Path
  source: WalkedNode
  sourceOwnerNodes: Array<WalkedNode>
  ownerNodes: Array<WalkedNode>
  index: number
  sameArray: boolean
}

/**
 * Resolve a `move` on the document before it moves anything, or return
 * `undefined` when it would change nothing: a path that addresses no
 * node or child array, a destination inside the moved node, a sibling
 * that already has the moved node's key, or the node's own place.
 */
export function resolveMoveTarget(
  editor: Editor,
  operation: MoveOperation,
): MoveTarget | undefined {
  const sourceWalk = walkPath(editor.snapshot, operation.from)

  if (
    sourceWalk.status !== 'found' ||
    sourceWalk.rest.length > 0 ||
    sourceWalk.nodes.length === 0
  ) {
    return undefined
  }

  const source = sourceWalk.nodes.at(-1)!
  const destination = resolveSibling(editor, operation.path, operation.position)

  if (!destination) {
    return undefined
  }

  const ownerPath = destination.ownerNodes.at(-1)?.path ?? []

  if (pathContains(source.path, ownerPath)) {
    // The destination is the moved node or inside it.
    return undefined
  }

  const sameArray = destination.siblings === source.siblings

  if (
    sameArray &&
    (destination.index === source.index ||
      destination.index === source.index + 1)
  ) {
    // The node would land where it already is.
    return undefined
  }

  if (
    source.node._key !== undefined &&
    destination.siblings.some(
      (sibling, index) =>
        sibling?._key === source.node._key &&
        !(sameArray && index === source.index),
    )
  ) {
    return undefined
  }

  return {
    kind: 'move',
    from: source.path,
    path: destination.path,
    source,
    sourceOwnerNodes: sourceWalk.nodes.slice(0, -1),
    ownerNodes: destination.ownerNodes,
    index: destination.index,
    sameArray,
  }
}

type Destination = {
  path: Path
  ownerNodes: Array<WalkedNode>
  siblings: ReadonlyArray<WalkedNode['node']>
  index: number
}

function resolveSibling(
  editor: Editor,
  path: Path,
  position: 'before' | 'after',
): Destination | undefined {
  const walk = walkPath(editor.snapshot, path)

  if (walk.status === 'missing') {
    // Index `0` of an empty array is the only anchor that names no node.
    // The walk reports a missing or non-array field as `[]` too, so the
    // field itself has to be an array.
    return position === 'before' &&
      walk.segmentIndex === path.length - 1 &&
      path[path.length - 1] === 0 &&
      walk.siblings.length === 0 &&
      isExistingArray(walk.nodes.at(-1), path.at(-2))
      ? {
          path: [...arrayPathOf(walk.nodes), 0],
          ownerNodes: walk.nodes,
          siblings: walk.siblings,
          index: 0,
        }
      : undefined
  }

  if (
    walk.status !== 'found' ||
    walk.rest.length > 0 ||
    walk.nodes.length === 0
  ) {
    return undefined
  }

  const sibling = walk.nodes.at(-1)!
  const ownerNodes = walk.nodes.slice(0, -1)

  return {
    path: sibling.path,
    ownerNodes,
    siblings: sibling.siblings,
    index: position === 'after' ? sibling.index + 1 : sibling.index,
  }
}

/**
 * Whether the array a path of one node segment (`owner` undefined) or a
 * field of `owner` names exists in the document. The root always does.
 */
function isExistingArray(
  owner: WalkedNode | undefined,
  fieldName: Path[number] | undefined,
): boolean {
  if (!owner) {
    return fieldName === undefined
  }

  return (
    typeof fieldName === 'string' &&
    Array.isArray((owner.node as Record<string, unknown>)[fieldName])
  )
}

/**
 * The path of the structural child array of the last of `ownerNodes`, or
 * `[]` for the root.
 */
export function arrayPathOf(ownerNodes: ReadonlyArray<WalkedNode>): Path {
  const owner = ownerNodes.at(-1)

  return owner ? [...owner.path, owner.children!.fieldName] : []
}
