import type {InsertPatch, Patch} from '@portabletext/patches'
import {
  getEnclosingBlock,
  pathContains,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
  parsePatch,
} from '@sanity/diff-match-patch'
import type {Node} from '../engine/interfaces/node'
import type {EngineOperation} from '../engine/interfaces/operation'
import type {HistoryOperation} from '../history'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {Path} from '../types/paths'
import {debug} from './debug'

/**
 * This will adjust the operation paths and offsets according to the
 * remote patches by other editors since the step operations was performed.
 *
 * With keyed paths, block-level path adjustments are no-ops because keys
 * are stable across insertions and removals. Only text offsets within
 * the same node need adjustment (diffMatchPatch).
 */
export function transformOperation(
  editor: PortableTextEditorEngine,
  patch: Patch,
  operation: HistoryOperation,
): HistoryOperation[] {
  const snapshot: TraversalSnapshot = editor.snapshot
  const transformedOperation = {...operation}

  if (transformedOperation.type === 'move') {
    // Undo moves the node from where the move put it back next to its old
    // neighbour, so both must survive the remote change. Text inside the
    // node keeps its offsets wherever the node is.
    const paths = transformedOperation.inverse
      ? [transformedOperation.inverse.from, transformedOperation.inverse.path]
      : [transformedOperation.from, transformedOperation.path]

    if (paths.some((path) => patchRemoves(patch, path))) {
      debug.history(
        `Skipping 'move' operation whose node or return placement the '${patch.type}' patch removed`,
      )
      return []
    }

    return [transformedOperation]
  }

  if (patch.type === 'insert') {
    // An `insert` operation's path is the sibling it was placed next to; the
    // node it created, which undo removes, is at its inverse path.
    const affectedPath =
      transformedOperation.type === 'insert'
        ? transformedOperation.inverse?.path
        : 'path' in transformedOperation &&
            Array.isArray(transformedOperation.path)
          ? transformedOperation.path
          : undefined

    if (
      affectedPath !== undefined &&
      insertPatchReplacesTarget(patch, affectedPath)
    ) {
      debug.history(
        `Skipping '${transformedOperation.type}' operation that targeted a node the '${patch.position}' insert removed or reused the key of`,
      )
      return []
    }
    debug.history(
      `No path adjustment needed for '${transformedOperation.type}' operation and patch '${patch.type}' (keyed paths)`,
    )
    return [transformedOperation]
  }

  if (patch.type === 'unset' && patch.path.length > 0) {
    // If this operation targets anything inside the subtree that got
    // removed, drop it. With keyed paths, other operations' paths don't
    // need adjustment. Compare path prefixes rather than resolving
    // against the tree — `editor.snapshot.context.value` reflects the post-patch state
    // where the removed subtree is already gone.
    if (
      'path' in transformedOperation &&
      Array.isArray(transformedOperation.path) &&
      pathContains(patch.path, transformedOperation.path)
    ) {
      debug.history('Skipping transformation that targeted removed block')
      return []
    }
    return [transformedOperation]
  }
  // Someone reset the whole value
  if (patch.type === 'unset' && patch.path.length === 0) {
    debug.history(
      `Adjusting selection for unset everything patch and ${operation.type} operation`,
    )
    return []
  }

  if (patch.type === 'diffMatchPatch') {
    const operationTargetBlock = findOperationTargetBlock(
      snapshot,
      editor,
      transformedOperation,
    )
    const patchTargetBlock = getEnclosingBlock(snapshot, patch.path)
    if (
      !operationTargetBlock ||
      !patchTargetBlock ||
      operationTargetBlock._key !== patchTargetBlock.node._key
    ) {
      return [transformedOperation]
    }
    const diffPatches = parsePatch(patch.value)
    diffPatches.forEach((diffPatch) => {
      let adjustOffsetBy = 0
      let changedOffset = diffPatch.utf8Start1
      const {diffs} = diffPatch
      diffs.forEach((diff, index) => {
        const [diffType, text] = diff
        if (diffType === DIFF_INSERT) {
          adjustOffsetBy += text.length
          changedOffset += text.length
        } else if (diffType === DIFF_DELETE) {
          adjustOffsetBy -= text.length
          changedOffset -= text.length
        } else if (diffType === DIFF_EQUAL) {
          // Only up to the point where there are no other changes
          if (!diffs.slice(index).every(([dType]) => dType === DIFF_EQUAL)) {
            changedOffset += text.length
          }
        }
      })
      // Adjust accordingly if someone inserted text in the same node before us
      if (transformedOperation.type === 'insert.text') {
        if (changedOffset < transformedOperation.offset) {
          transformedOperation.offset += adjustOffsetBy
        }
      }
      // Adjust accordingly if someone removed text in the same node before us
      if (transformedOperation.type === 'remove.text') {
        if (
          changedOffset <=
          transformedOperation.offset - transformedOperation.text.length
        ) {
          transformedOperation.offset += adjustOffsetBy
        }
      }
      // Adjust set.selection operation's points to new offset
      if (transformedOperation.type === 'set.selection') {
        const currentFocus = transformedOperation.properties?.focus
          ? {...transformedOperation.properties.focus}
          : undefined
        const currentAnchor = transformedOperation?.properties?.anchor
          ? {...transformedOperation.properties.anchor}
          : undefined
        const newFocus = transformedOperation?.newProperties?.focus
          ? {...transformedOperation.newProperties.focus}
          : undefined
        const newAnchor = transformedOperation?.newProperties?.anchor
          ? {...transformedOperation.newProperties.anchor}
          : undefined
        if ((currentFocus && currentAnchor) || (newFocus && newAnchor)) {
          const points = [currentFocus, currentAnchor, newFocus, newAnchor]
          points.forEach((point) => {
            if (point && changedOffset < point.offset) {
              point.offset += adjustOffsetBy
            }
          })
          if (currentFocus && currentAnchor) {
            transformedOperation.properties = {
              focus: currentFocus,
              anchor: currentAnchor,
            }
          }
          if (newFocus && newAnchor) {
            transformedOperation.newProperties = {
              focus: newFocus,
              anchor: newAnchor,
            }
          }
        }
      }
    })
    return [transformedOperation]
  }
  return [transformedOperation]
}

/**
 * Whether `patch` removes what `path` addresses, or replaces it with a node
 * that reuses its key.
 */
function patchRemoves(patch: Patch, path: Path): boolean {
  if (patch.type === 'unset') {
    return patch.path.length === 0 || pathContains(patch.path, path)
  }

  if (patch.type === 'insert') {
    return insertPatchReplacesTarget(patch, path)
  }

  if (patch.type === 'set') {
    return patch.path.length === 0 || pathContains(patch.path, path)
  }

  return false
}

function insertPatchReplacesTarget(
  patch: InsertPatch,
  operationPath: Path,
): boolean {
  if (patch.position !== 'replace') {
    return false
  }

  if (pathContains(patch.path, operationPath)) {
    return true
  }

  // A replace addressed by index can't be matched against a keyed path, but
  // an item that reuses the removed node's key now answers to that path.
  const arrayFieldPath = patch.path.slice(0, -1)

  return patch.items.some(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      !Array.isArray(item) &&
      typeof item['_key'] === 'string' &&
      pathContains([...arrayFieldPath, {_key: item['_key']}], operationPath),
  )
}

function findOperationTargetBlock(
  snapshot: TraversalSnapshot,
  editor: PortableTextEditorEngine,
  operation: EngineOperation,
): Node | undefined {
  if (operation.type === 'set.selection' && editor.snapshot.context.selection) {
    const block = getEnclosingBlock(
      snapshot,
      editor.snapshot.context.selection.focus.path,
    )
    return block?.node
  }
  if ('path' in operation) {
    const block = getEnclosingBlock(snapshot, operation.path)
    return block?.node
  }
  return undefined
}
