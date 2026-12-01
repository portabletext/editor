import {
  isTypedObject,
  isSpanNode,
  isTextBlockNode,
  type PortableTextObject,
} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {isEditableContainer} from '../schema/is-editable-container'
import {getNode} from './get-node'
import {isBlock} from './is-block'
import {isObject} from './is-object'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkedNode, walkPath} from './walk-path'

/**
 * Check whether `node`, at `path`, is an object that is not a registered container.
 * A text block at a block position and a span inside such a text block are not objects.
 * Anything else with a `_type` is, including a span at a block position and a text block inside another text block's `children`.
 *
 * @public
 */
export function isLeafObject(
  snapshot: TraversalSnapshot,
  node: unknown,
  path: Path,
): node is PortableTextObject {
  const entry = getNode(snapshot, path)
  // A data path names its owner, which is judged at its own path. Any other
  // node there, such as an annotation, keeps its shape answer.
  const nodePath =
    entry === undefined
      ? undefined
      : entry.node === node
        ? entry.path
        : walkedNode(walkPath(snapshot, path))
          ? path
          : undefined
  return (
    isTypedObject(node) &&
    (nodePath === undefined
      ? isObject(snapshot, node)
      : isBlock(snapshot, nodePath)
        ? !isTextBlockNode(snapshot.context, node)
        : !isSpanNode(snapshot.context, node)) &&
    !isEditableContainer(snapshot, node as PortableTextObject, nodePath ?? path)
  )
}
