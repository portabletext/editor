import {
  getChildren,
  getNode,
  pathContains,
  pathEquals,
} from '@portabletext/traversal'
import {parentPath} from '../engine/path/parent-path'
import type {OperationImplementation} from './operation.types'

/**
 * Move the block at `at` next to the block at `to`: after it when both
 * share a parent and `at` comes first, before it otherwise. A block whose
 * key a sibling at the destination already has gets a new key first.
 * Both blocks are resolved before anything is written, and a block can't
 * move into itself, so the rename never happens without the move.
 */
export const moveBlockOperationImplementation: OperationImplementation<
  'move.block'
> = ({snapshot, operation}) => {
  const editor = operation.editor
  const origin = getNode(editor.snapshot, operation.at)
  const destination = getNode(editor.snapshot, operation.to)

  if (!origin || !destination || pathContains(origin.path, destination.path)) {
    return
  }

  const originParentPath = parentPath(origin.path)
  const destinationParentPath = parentPath(destination.path)
  const siblings = getChildren(editor.snapshot, originParentPath)
  const originIndex = siblings.findIndex(
    (sibling) => sibling.node._key === origin.node._key,
  )
  const sameParent = pathEquals(originParentPath, destinationParentPath)
  // Direction only means something when both blocks share a parent. A
  // destination in another container can reuse the key of one of the
  // origin's siblings, so a key lookup alone would pick the wrong side.
  const destinationIndex = sameParent
    ? siblings.findIndex(
        (sibling) => sibling.node._key === destination.node._key,
      )
    : -1
  const movingDown =
    originIndex !== -1 &&
    destinationIndex !== -1 &&
    originIndex < destinationIndex
  const collides =
    !sameParent &&
    getChildren(editor.snapshot, destinationParentPath).some(
      (sibling) => sibling.node._key === origin.node._key,
    )
  const key = collides ? snapshot.context.keyGenerator() : origin.node._key

  if (collides) {
    editor.apply({type: 'set', path: [...origin.path, '_key'], value: key})
  }

  editor.apply({
    type: 'move',
    from: collides ? [...origin.path.slice(0, -1), {_key: key}] : origin.path,
    position: movingDown ? 'after' : 'before',
    path: destination.path,
  })
}
