import {
  isSpan,
  isTextBlock,
  type PortableTextTextBlock,
} from '@portabletext/schema'
import {
  getNode,
  getSibling,
  isKeyedSegment,
  pathEquals,
} from '@portabletext/traversal'
import {withoutStepDelivery} from '../engine/core/step-channel'
import {withoutNormalizing} from '../engine/editor/normalize'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import type {Range} from '../engine/interfaces/range'
import {isBackwardRange} from '../engine/range/is-backward-range'
import {isRange} from '../engine/range/is-range'
import type {PortableTextEditorEngine} from '../types/editor-engine'

/**
 * Merge a node at the given path into its previous sibling using only
 * patch-compliant operations.
 *
 * A text block merges by moving its children into the previous block and
 * removing it. A span merges as text (insert.text + unset), and because
 * those pieces would map refs as a removal, all active refs are
 * pre-transformed with merge semantics and the pieces are applied without
 * mapping refs through their steps.
 */
export function applyMergeNode(
  editor: PortableTextEditorEngine,
  path: Path,
  position: number,
): void {
  const nodeEntry = getNode(editor.snapshot, path)

  if (!nodeEntry) {
    return
  }

  const node = nodeEntry.node
  const prevSibling = getSibling(editor.snapshot, path, {direction: 'backward'})

  if (!prevSibling) {
    return
  }

  const prevPath = prevSibling.path

  if (isTextBlock({schema: editor.snapshot.context.schema}, node)) {
    mergeBlock(editor, node, path, prevPath)
    return
  }

  if (!isSpan({schema: editor.snapshot.context.schema}, node)) {
    return
  }

  const prevKey = prevSibling.node._key ?? ''

  // Pre-transform all refs with merge semantics
  for (const ref of editor.pathRefs) {
    const current = ref.current
    if (current) {
      ref.current = transformPathForMerge(current, path, prevKey, position)
    }
  }
  for (const ref of editor.pointRefs) {
    const current = ref.current
    if (current) {
      ref.current = transformPointForMerge(current, path, prevKey, position)
    }
  }
  for (const ref of editor.rangeRefs) {
    const current = ref.current
    if (current) {
      const anchor = transformPointForMerge(
        current.anchor,
        path,
        prevKey,
        position,
      )
      const focus = transformPointForMerge(
        current.focus,
        path,
        prevKey,
        position,
      )
      if (anchor && focus) {
        ref.current = {anchor, focus}
      } else {
        ref.current = null
        ref.unref()
      }
    }
  }

  // Pre-transform editor.selection
  if (editor.snapshot.context.selection) {
    const anchor = transformPointForMerge(
      editor.snapshot.context.selection.anchor,
      path,
      prevKey,
      position,
    )
    const focus = transformPointForMerge(
      editor.snapshot.context.selection.focus,
      path,
      prevKey,
      position,
    )
    if (anchor && focus) {
      editor.snapshot.context.selection = {
        anchor,
        focus,
        backward: isBackwardRange({anchor, focus}, editor.snapshot.context),
      }
    }
  }

  // Save the pre-transformed selection
  const savedSelection = editor.snapshot.context.selection

  // Pre-transform DOM-layer pending state with merge semantics, then
  // suppress transforms during the decomposed operations by clearing them.
  // These properties are added by the DOM plugin at runtime.
  const editorAny = editor as unknown as Record<string, unknown>
  const savedPendingDiffs = editorAny['pendingDiffs']
  const savedPendingSelection = editorAny['pendingSelection']
  const savedPendingAction = editorAny['pendingAction']

  if (Array.isArray(savedPendingDiffs) && savedPendingDiffs.length > 0) {
    editorAny['pendingDiffs'] = savedPendingDiffs
      .map(
        (textDiff: {
          diff: {start: number; end: number; text: string}
          id: number
          path: Path
        }) => transformTextDiffForMerge(textDiff, path, prevKey, position),
      )
      .filter(Boolean)
  }

  if (
    savedPendingSelection &&
    typeof savedPendingSelection === 'object' &&
    'anchor' in (savedPendingSelection as Record<string, unknown>) &&
    'focus' in (savedPendingSelection as Record<string, unknown>)
  ) {
    const sel = savedPendingSelection as Range
    const anchor = transformPointForMerge(sel.anchor, path, prevKey, position)
    const focus = transformPointForMerge(sel.focus, path, prevKey, position)
    editorAny['pendingSelection'] = anchor && focus ? {anchor, focus} : null
  }

  if (
    savedPendingAction &&
    typeof savedPendingAction === 'object' &&
    'at' in (savedPendingAction as Record<string, unknown>)
  ) {
    const action = savedPendingAction as {at: Point | Range}
    if ('offset' in action.at && typeof action.at.offset === 'number') {
      const at = transformPointForMerge(
        action.at as Point,
        path,
        prevKey,
        position,
      )
      editorAny['pendingAction'] = at ? {...action, at} : null
    } else if (isRange(action.at)) {
      const anchor = transformPointForMerge(
        action.at.anchor,
        path,
        prevKey,
        position,
      )
      const focus = transformPointForMerge(
        action.at.focus,
        path,
        prevKey,
        position,
      )
      editorAny['pendingAction'] =
        anchor && focus ? {...action, at: {anchor, focus}} : null
    }
  }

  // Save the pre-transformed pending state and clear it so decomposed
  // operations don't double-transform it
  const preTransformedPendingDiffs = editorAny['pendingDiffs']
  const preTransformedPendingSelection = editorAny['pendingSelection']
  const preTransformedPendingAction = editorAny['pendingAction']
  editorAny['pendingDiffs'] = []
  editorAny['pendingSelection'] = null
  editorAny['pendingAction'] = null

  try {
    withoutNormalizing(editor, () => {
      // Text moving between spans has no step that maps its offsets yet.
      withoutStepDelivery(editor, () => {
        if (node.text.length > 0) {
          editor.apply({
            type: 'insert.text',
            path: prevPath,
            offset: position,
            text: node.text,
          })
        }
        editor.apply({type: 'unset', path})
      })
    })
  } finally {
    // Restore pre-transformed selection
    editor.snapshot.context.selection = savedSelection

    // Restore pre-transformed pending state
    editorAny['pendingDiffs'] = preTransformedPendingDiffs
    editorAny['pendingSelection'] = preTransformedPendingSelection
    editorAny['pendingAction'] = preTransformedPendingAction
  }
}

/**
 * Merge a text block into its previous sibling: move each child to the end
 * of the previous block, in order, then remove the emptied block. Positions
 * in the moved children follow them.
 */
function mergeBlock(
  editor: PortableTextEditorEngine,
  block: PortableTextTextBlock,
  path: Path,
  prevPath: Path,
): void {
  const previous = getNode(editor.snapshot, prevPath)

  if (
    !previous ||
    !isTextBlock({schema: editor.snapshot.context.schema}, previous.node)
  ) {
    return
  }

  const previousChildCount = previous.node.children.length

  withoutNormalizing(editor, () => {
    // Each move takes the first child, so the next one slides into its
    // place.
    for (let index = 0; index < block.children.length; index++) {
      const previousCount = previousChildCount + index

      editor.apply({
        type: 'move',
        from: [...path, 'children', 0],
        position: previousCount === 0 ? 'before' : 'after',
        path: [...prevPath, 'children', Math.max(previousCount - 1, 0)],
      })
    }

    editor.apply({type: 'unset', path})
  })
}

/**
 * Transform a text diff for a merge operation.
 */
function transformTextDiffForMerge(
  textDiff: {
    diff: {start: number; end: number; text: string}
    id: number
    path: Path
  },
  mergePath: Path,
  prevKey: string,
  position: number,
): {
  diff: {start: number; end: number; text: string}
  id: number
  path: Path
} | null {
  const {path, diff, id} = textDiff

  if (!pathEquals(mergePath, path)) {
    const newPath = transformPathForMerge(path, mergePath, prevKey, position)
    if (!newPath) {
      return null
    }
    return {diff, id, path: newPath}
  }

  return {
    diff: {
      start: diff.start + position,
      end: diff.end + position,
      text: diff.text,
    },
    id,
    path: transformPathForMerge(path, mergePath, prevKey, position)!,
  }
}

/**
 * Transform a path for a span merge with keyed paths: the merged span's
 * path gets the previous sibling's key.
 */
function transformPathForMerge(
  path: Path,
  mergePath: Path,
  prevKey: string,
  _position: number,
): Path | null {
  const p = [...path]

  if (pathEquals(mergePath, p)) {
    for (let i = p.length - 1; i >= 0; i--) {
      if (isKeyedSegment(p[i])) {
        p[i] = {_key: prevKey}
        break
      }
    }
  }

  return p
}

/**
 * Transform a point for a merge_node operation with keyed paths.
 *
 * If the point is inside the merged node, its offset shifts by `position`
 * (the number of characters already in the merge target for span merges).
 */
function transformPointForMerge(
  point: Point,
  mergePath: Path,
  prevKey: string,
  position: number,
): Point {
  let {path, offset} = point

  if (pathEquals(mergePath, path)) {
    offset += position
  }

  path = transformPathForMerge(path, mergePath, prevKey, position)!

  return {path, offset}
}
