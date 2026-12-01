import {isTextBlock} from '@portabletext/schema'
import {serializePath} from '../../paths/serialize-path'
import {getNode} from '../../traversal/get-node'
import {getNodes} from '../../traversal/get-nodes'
import {hasNode} from '../../traversal/has-node'
import type {Editor} from '../interfaces/editor'
import type {EngineOperation} from '../interfaces/operation'
import type {Path} from '../interfaces/path'
import {isNormalizing} from './is-normalizing'
import {setNormalizing} from './set-normalizing'

export function normalize(
  editor: Editor,
  options: {force?: boolean; operation?: EngineOperation} = {},
): void {
  const {force = false, operation} = options
  const getDirtyPaths = (editor: Editor) => {
    return editor.dirtyPaths
  }

  const getDirtyPathKeys = (editor: Editor) => {
    return editor.dirtyPathKeys
  }

  const popDirtyPath = (editor: Editor): Path => {
    const path = getDirtyPaths(editor).pop()!
    const key = serializePath(path)
    getDirtyPathKeys(editor).delete(key)
    return path
  }

  if (!isNormalizing(editor)) {
    return
  }

  if (force) {
    const allPaths = Array.from(
      getNodes(editor.snapshot),
      (entry) => entry.path,
    )
    const allPathKeys = new Set(allPaths.map((p) => serializePath(p)))
    editor.dirtyPaths = allPaths
    editor.dirtyPathKeys = allPathKeys
  }

  if (getDirtyPaths(editor).length === 0) {
    return
  }

  withoutNormalizing(editor, () => {
    /*
      Fix dirty elements with no children.
      editor.normalizeNode() does fix this, but some normalization fixes also require it to work.
      Running an initial pass avoids the catch-22 race condition.
    */
    for (const dirtyPath of getDirtyPaths(editor)) {
      if (dirtyPath.length === 0) {
        continue
      }

      if (hasNode(editor.snapshot, dirtyPath)) {
        const entry = getNode(editor.snapshot, dirtyPath)
        if (!entry) {
          continue
        }
        const entryNode = entry.node

        /*
          The default normalizer inserts an empty text node in this scenario, but it can be customised.
          So there is some risk here.

          As long as the normalizer only inserts child nodes for this case it is safe to do in any order;
          by definition adding children to an empty node can't cause other paths to change.
        */
        if (
          isTextBlock({schema: editor.snapshot.context.schema}, entryNode) &&
          entryNode.children.length === 0
        ) {
          editor.applyContext.push(Object.freeze({kind: 'normalization'}))
          try {
            editor.normalizeNode([entry.node, entry.path], {operation})
          } finally {
            editor.applyContext.pop()
          }
        }
      }
    }

    let dirtyPaths = getDirtyPaths(editor)
    // A keyless insert dirties only its parent, so the dirty set grows while
    // the parent keys its children. Budget against the largest set seen.
    let maxDirtyPathsLength = dirtyPaths.length
    let iteration = 0

    while (dirtyPaths.length !== 0) {
      if (
        !editor.shouldNormalize({
          dirtyPaths,
          iteration,
          maxDirtyPathsLength,
          operation,
        })
      ) {
        return
      }

      const dirtyPath = popDirtyPath(editor)

      // If the node doesn't exist in the tree, it does not need to be normalized.
      if (dirtyPath.length === 0) {
        editor.applyContext.push(Object.freeze({kind: 'normalization'}))
        try {
          editor.normalizeNode([editor, dirtyPath], {operation})
        } finally {
          editor.applyContext.pop()
        }
      } else if (hasNode(editor.snapshot, dirtyPath)) {
        const entry = getNode(editor.snapshot, dirtyPath)
        if (entry) {
          editor.applyContext.push(Object.freeze({kind: 'normalization'}))
          try {
            editor.normalizeNode([entry.node, entry.path], {operation})
          } finally {
            editor.applyContext.pop()
          }
        }
      }
      iteration++
      dirtyPaths = getDirtyPaths(editor)
      maxDirtyPathsLength = Math.max(maxDirtyPathsLength, dirtyPaths.length)
    }
  })
}

export function withoutNormalizing(editor: Editor, fn: () => void): void {
  const value = isNormalizing(editor)
  setNormalizing(editor, false)
  try {
    fn()
  } finally {
    setNormalizing(editor, value)
  }
  normalize(editor)
}
