import {getStructuralCorrection} from '@portabletext/repair'
import {getNode} from '@portabletext/traversal'
import {debug} from '../../internal-utils/debug'
import {collectDescendantPaths} from '../../paths/get-dirty-paths'
import {hasUsableKey} from '../../paths/node-segment'
import {serializePath} from '../../paths/serialize-path'
import {resolveContainerAt} from '../../schema/resolve-container-at'
import {isNonArrayObject} from '../../utils/is-non-array-object'
import type {Editor} from '../interfaces/editor'
import type {EngineOperation} from '../interfaces/operation'
import type {Path} from '../interfaces/path'
import {isAncestorPath} from '../path/is-ancestor-path'
import {parentPath} from '../path/parent-path'
import {pathLevels} from '../path/path-levels'
import {hasRemoteOrReplayFrame} from './apply-context'
import {
  applyStructuralCorrection,
  getSiblings,
  structuralMessage,
} from './normalize-node'
import type {OperationTarget} from './operation-target'
import {walkParent} from './walk-parent'

/**
 * Repairs a missing `_key`, a duplicate `_key`, a missing `_type`, missing
 * `children` and a missing span `text` on the nodes `operation` just wrote,
 * so the next operation of a Behavior group, which runs with normalization
 * deferred, finds them valid. Every other correction waits for
 * normalization.
 *
 * The work is bounded by what the operation touched: the node it wrote, and
 * its subtree when the operation introduced one. `dirtyPaths` is the result
 * of `getDirtyPaths` for the operation, which also names the ancestors and
 * siblings a text edit or a property change cannot invalidate, so
 * `getValidityPaths` keeps only the nodes the operation can have made
 * invalid. A repair is an operation itself and runs this pass for its own
 * writes, which schedules the subtree a repaired `_type` newly exposes.
 *
 * Remote, undo and redo frames are left alone: later patches in a remote
 * batch were written against the unrepaired document, and a replay would
 * leave history entries aimed at the old key.
 */
export function repairValidity(
  editor: Editor,
  {
    operation,
    target,
    dirtyPaths,
  }: {
    operation: EngineOperation
    target: OperationTarget
    dirtyPaths: ReadonlyArray<Path>
  },
): void {
  if (hasRemoteOrReplayFrame(editor.applyContext)) {
    return
  }

  const paths = getValidityPaths(editor, operation, target, dirtyPaths)

  if (paths.length === 0) {
    return
  }

  editor.applyContext.push(Object.freeze({kind: 'normalization'}))
  try {
    for (const path of paths) {
      repairNodeAt(editor, path)
    }
  } finally {
    editor.applyContext.pop()
  }
}

function repairNodeAt(editor: Editor, path: Path): void {
  const entry = getNode(editor.snapshot, path)

  if (!entry || !isNonArrayObject(entry.node)) {
    return
  }

  const parentEntry = walkParent(editor.snapshot, entry.path)
  const parent = parentEntry
    ? {node: parentEntry.node, path: parentEntry.path}
    : undefined

  const correction = getStructuralCorrection(
    {
      schema: editor.snapshot.context.schema,
      keyGenerator: editor.snapshot.context.keyGenerator,
    },
    {
      node: entry.node,
      path: entry.path,
      parent,
      siblings: () => {
        const serializedPath = serializePath(entry.path)

        if (
          !entry.path.some((segment) => typeof segment === 'number') &&
          editor.indexMap.has(serializedPath) &&
          !editor.indexMap.isRepeated(serializedPath)
        ) {
          // The index map holds one node at this keyed path, so no sibling
          // shares its key and the group needs no scan.
          return undefined
        }

        return getSiblings(editor, entry.path, parent)
      },
    },
  )

  if (!correction || correction.type === 'non-object') {
    return
  }

  debug.normalization(
    structuralMessage(correction, editor.snapshot.context.schema.span.name),
  )
  applyStructuralCorrection(editor, correction)
}

/**
 * The paths whose nodes `operation` can have made invalid, parents before
 * their descendants.
 */
function getValidityPaths(
  editor: Editor,
  operation: EngineOperation,
  target: OperationTarget,
  dirtyPaths: ReadonlyArray<Path>,
): Array<Path> {
  switch (operation.type) {
    case 'set.selection':
      return []

    case 'insert.text':
    case 'remove.text': {
      // The span itself: the ancestors a text edit dirties cannot become
      // invalid by it, and scanning the root's children would grow with the
      // document.
      const spanPath = dirtyPaths.at(-1)
      return spanPath ? [spanPath] : []
    }

    case 'insert': {
      if (target.kind !== 'node' && target.kind !== 'position') {
        return []
      }
      if (!isNonArrayObject(operation.node)) {
        return []
      }
      if (typeof operation.node._key === 'string' && operation.node._key) {
        // `getDirtyPaths` lists the ancestors of the reference sibling, then
        // the inserted node, then its descendants.
        return dirtyPaths.slice(pathLevels(operation.path).length)
      }
      // A keyless node has no name, so `getDirtyPaths` dirties only its
      // parent. Address the node by the index the insert put it at.
      const referenceIndex =
        target.kind === 'node' ? target.nodes.at(-1)!.index : target.index
      const insertedIndex =
        operation.position === 'after' ? referenceIndex + 1 : referenceIndex
      return withSubtree(editor, [
        ...operation.path.slice(0, -1),
        insertedIndex,
      ])
    }

    case 'set': {
      if (operation.path.length === 0) {
        return dirtyPaths.filter((path) => path.length > 0)
      }
      if (target.kind !== 'node') {
        return []
      }
      const walked = target.nodes.at(-1)!
      if (target.propertyPath.length === 0) {
        // A node replaced wholesale may carry a different or no `_key`, so
        // the path the operation named may no longer find it. The index
        // does.
        return withSubtree(editor, [...walked.path.slice(0, -1), walked.index])
      }
      return getPropertyValidityPaths(
        editor,
        operation,
        target.propertyPath,
        walked,
        dirtyPaths,
      )
    }

    case 'unset': {
      if (target.kind !== 'node' || target.propertyPath.length === 0) {
        // A removed node leaves its siblings valid.
        return []
      }
      return getPropertyValidityPaths(
        editor,
        operation,
        target.propertyPath,
        target.nodes.at(-1)!,
        dirtyPaths,
      )
    }
  }
}

function getPropertyValidityPaths(
  editor: Editor,
  operation: Extract<EngineOperation, {type: 'set' | 'unset'}>,
  propertyPath: ReadonlyArray<string>,
  walked: {path: Path; index: number},
  dirtyPaths: ReadonlyArray<Path>,
): Array<Path> {
  const property = propertyPath[0]
  const walkedPath = walked.path

  if (property === '_key') {
    if (
      propertyPath.length === 1 &&
      !hasUsableKey(operationKeyValue(operation))
    ) {
      // `getDirtyPaths` keeps the old key in the path when the new one is
      // unusable, and that key no longer finds the node. Its index does.
      return [[...walkedPath.slice(0, -1), walked.index]]
    }

    // The node's old key no longer names it. `getDirtyPaths` names it by its
    // new key, or by index when the node had none, and lists it last.
    const nodePath = dirtyPaths.at(-1)
    return nodePath
      ? [
          nodePath,
          ...dirtyPaths.filter((path) => isAncestorPath(nodePath, path)),
        ]
      : []
  }

  // The node itself, and the children a replaced child array brought along.
  const paths = [
    walkedPath,
    ...dirtyPaths.filter((path) => isAncestorPath(walkedPath, path)),
  ]

  if (
    property === '_type' &&
    operation.type === 'set' &&
    propertyPath.length === 1
  ) {
    // The node now has a type, so its children and the descendants below
    // them have a kind and are checked against it. `getDirtyPaths` lists
    // only the node and its ancestors for this write.
    return withSubtree(editor, walkedPath)
  }

  return paths
}

function operationKeyValue(
  operation: Extract<EngineOperation, {type: 'set' | 'unset'}>,
): unknown {
  return operation.type === 'set' ? operation.value : undefined
}

function withSubtree(editor: Editor, nodePath: Path): Array<Path> {
  const entry = getNode(editor.snapshot, nodePath)

  if (!entry) {
    return []
  }

  const paths: Array<Path> = [entry.path]
  const registration =
    entry.path.length > 1
      ? resolveContainerAt(
          {context: editor.snapshot.context},
          parentPath(entry.path),
        )
      : undefined

  collectDescendantPaths(
    editor.snapshot.context,
    entry.node,
    entry.path,
    paths,
    registration && 'field' in registration ? registration : undefined,
  )

  return paths
}
